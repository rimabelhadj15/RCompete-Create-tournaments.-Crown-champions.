import {
    getCompetitions,
    addCompetition,
    updateCompetition,
    deleteCompetition
} from "../storage/storage.js";

import { generateFixtures } from "../matches/matches.js";

export async function initializeCompetitions() {
    const modalContainer = document.getElementById("competition-modal-container");

    const response = await fetch(
        new URL("./competitions.html", import.meta.url)
    );

    if (!response.ok) {
        throw new Error("Could not load the competition form.");
    }

    modalContainer.innerHTML = await response.text();

    const dialog = document.getElementById("create-competition-dialog");
    const form = document.getElementById("create-competition-form");
    const errorMessage = document.getElementById("competition-form-error");
    const competitionList = document.getElementById("competitions-list");

    const openButton = document.getElementById("open-create-competition");
    const dashboardCreateButton = document.getElementById("dashboard-create-button");
    const closeButton = document.getElementById("close-create-dialog");
    const cancelButton = document.getElementById("cancel-create-dialog");

    let selectedCompetitionId = null;
    let activeCompetitionTab = "overview";

    // SIDEBAR TOGGLE
    const appLayout = document.querySelector(".app-layout");
    const sidebarToggle = document.getElementById("sidebar-toggle");

    sidebarToggle?.addEventListener("click", () => {
        const isHidden = appLayout.classList.toggle("sidebar-hidden");
        appLayout.classList.add("sidebar-transitioning");
        sidebarToggle.setAttribute("aria-expanded", String(!isHidden));
        sidebarToggle.setAttribute("aria-label", isHidden ? "Show sidebar" : "Hide sidebar");

        window.setTimeout(() => {
            appLayout.classList.remove("sidebar-transitioning");
        }, 450);
    });

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]);
    }

    function openDialog() {
        errorMessage.textContent = "";
        form.reset();
        dialog.showModal();
    }

    function closeDialog() {
        dialog.close();
    }

    openButton.addEventListener("click", openDialog);
    dashboardCreateButton.addEventListener("click", openDialog);
    closeButton.addEventListener("click", closeDialog);
    cancelButton.addEventListener("click", closeDialog);

    // NAVIGATION

    function navigateTo(page) {
        document.querySelectorAll(".app-page").forEach(section => {
            section.classList.add("hidden");
        });

        const selectedPage = document.getElementById(`page-${page}`);
        if (selectedPage) selectedPage.classList.remove("hidden");

        document.querySelectorAll(".nav-link").forEach(link => {
            link.classList.toggle("active", link.dataset.page === page);
        });

        const titles = {
            dashboard: "Dashboard",
            competitions: "Competitions",
            matches: "Matches",
            leaderboard: "Leaderboard",
            settings: "Settings",
            "competition-detail": "Competition"
        };

        document.getElementById("page-title").textContent =
            titles[page] || "Dashboard";

        document.getElementById("current-page-name").textContent =
            `Workspace / ${titles[page] || "Dashboard"}`;

        if (page === "matches") renderAllMatches();
    }

    document.querySelectorAll(".nav-link").forEach(link => {
        link.addEventListener("click", event => {
            event.preventDefault();
            navigateTo(link.dataset.page);
        });
    });

    // STATISTICS

    function updateStatistics(competitions) {
        document.getElementById("total-competitions").textContent =
            competitions.length;

        document.getElementById("active-competitions").textContent =
            competitions.filter(item => item.status !== "deleted").length;

        document.getElementById("total-matches").textContent =
            competitions.reduce((total, competition) =>
                total + (competition.matches?.filter(
                    match => match.status === "completed"
                ).length || 0), 0
            );
    }

    // MATCH DISPLAY

    function renderMatch(match, competitionId) {
        const statusLabels = {
            scheduled: "Scheduled",
            postponed: "Postponed",
            completed: "Completed",
            waiting: "Awaiting winners",
            bye: "Advances automatically"
        };

        const home = escapeHTML(match.homeTeamName || "To be determined");
        const away = escapeHTML(match.awayTeamName || "To be determined");

        if (match.status === "bye") {
            return `
                <article class="match-card">
                    <div class="match-round">Round ${match.round}</div>
                    <div class="match-teams">
                        <strong>${home}</strong>
                        <span class="match-status">BYE · Advances automatically</span>
                    </div>
                </article>
            `;
        }

        if (match.status === "waiting") {
            return `
                <article class="match-card">
                    <div class="match-round">Round ${match.round}</div>
                    <div class="match-teams">
                        <strong>To be determined</strong>
                        <span class="match-score">vs</span>
                        <strong>To be determined</strong>
                    </div>
                    <span class="match-status">Awaiting winners</span>
                </article>
            `;
        }

        return `
            <article class="match-card ${match.status === "postponed" ? "postponed-match" : ""}">
                <div class="match-round">
                    Round ${match.round}
                    ${match.batch ? `· Batch ${match.batch}` : ""}
                </div>

                <div class="match-teams">
                    <strong>${home}</strong>
                    <span class="match-score">vs</span>
                    <strong>${away}</strong>
                </div>

                <div class="match-card-footer">
                    <span class="match-status">
                        ${statusLabels[match.status] || "Scheduled"}
                    </span>

                    <div class="match-actions">
                        ${match.status === "scheduled" ? `
                            <button data-match-action="postpone"
                                data-match-id="${match.id}"
                                data-competition-id="${competitionId}">
                                Postpone
                            </button>
                        ` : ""}

                        ${match.status === "postponed" ? `
                            <button data-match-action="restore"
                                data-match-id="${match.id}"
                                data-competition-id="${competitionId}">
                                Reschedule
                            </button>
                        ` : ""}
                    </div>
                </div>
            </article>
        `;
    }

    // COMPETITION LIST

    function renderCompetitions() {
        const competitions = getCompetitions();

        updateStatistics(competitions);

        if (!competitions.length) {
            competitionList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">🏆</div>
                    <h3>No competitions yet</h3>
                    <p>Create your first tournament to get started.</p>
                </div>
            `;
            return;
        }

        competitionList.innerHTML = competitions.map(competition => {
            const matches = competition.matches || [];

            return `
                <article class="competition-card"
                    data-open-competition="${competition.id}"
                    tabindex="0" role="button">

                    <div class="competition-card-header">
                        <div>
                            <h3>${escapeHTML(competition.name)}</h3>
                            <p class="competition-meta">
                                ${escapeHTML(competition.sport)} ·
                                ${escapeHTML(competition.format)}
                            </p>
                        </div>
                        <span class="competition-status">Active</span>
                    </div>

                    <div class="competition-details">
                        <span>${competition.teams.length} teams</span>
                        <span>${matches.length} matches</span>
                    </div>

                    <div class="competition-actions">
                        <span class="open-label">Open competition →</span>
                        <button class="delete-competition"
                            data-competition-action="delete"
                            data-competition-id="${competition.id}">
                            Delete
                        </button>
                    </div>
                </article>
            `;
        }).join("");
    }

    // OPEN COMPETITION WORKSPACE

    function openCompetition(id) {
        selectedCompetitionId = id;
        activeCompetitionTab = "overview";
        renderCompetitionWorkspace();
        navigateTo("competition-detail");
    }

    function renderCompetitionWorkspace() {
        const competition = getCompetitions().find(
            item => item.id === selectedCompetitionId
        );

        if (!competition) {
            navigateTo("competitions");
            return;
        }

        const matches = competition.matches || [];
        const completed = matches.filter(
            match => match.status === "completed"
        );

        document.getElementById("competition-detail-header").innerHTML = `
            <div>
                <p class="welcome-tag">COMPETITION WORKSPACE</p>
                <h2>${escapeHTML(competition.name)}</h2>
                <p class="competition-meta">
                    ${escapeHTML(competition.sport)} ·
                    ${escapeHTML(competition.format)} ·
                    ${competition.teams.length} teams
                </p>
            </div>
            <span class="competition-status">Active</span>
        `;

        document.querySelectorAll(".competition-tab").forEach(tab => {
            tab.classList.toggle(
                "active",
                tab.dataset.tab === activeCompetitionTab
            );
        });

        const content = document.getElementById("competition-tab-content");

        if (activeCompetitionTab === "overview") {
            content.innerHTML = `
                <div class="overview-grid">
                    <div class="stat-card">
                        <p>Teams</p>
                        <h3>${competition.teams.length}</h3>
                    </div>
                    <div class="stat-card">
                        <p>Total matches</p>
                        <h3>${matches.length}</h3>
                    </div>
                    <div class="stat-card">
                        <p>Completed</p>
                        <h3>${completed.length}</h3>
                    </div>
                </div>

                <h3 class="content-heading">Upcoming matches</h3>
                ${matches.filter(match =>
                    match.status === "scheduled" ||
                    match.status === "postponed"
                ).slice(0, 5).map(match =>
                    renderMatch(match, competition.id)
                ).join("") || `<p class="empty-message">No upcoming matches.</p>`}
            `;
        }

        if (activeCompetitionTab === "matches") {
            content.innerHTML = `
                <h3 class="content-heading">All matches</h3>
                ${matches.map(match =>
                    renderMatch(match, competition.id)
                ).join("") || `<p class="empty-message">No matches generated.</p>`}
            `;
        }

        if (activeCompetitionTab === "results") {
            content.innerHTML = `
                <h3 class="content-heading">Results</h3>
                ${completed.map(match =>
                    renderMatch(match, competition.id)
                ).join("") || `<p class="empty-message">No completed matches yet.</p>`}
            `;
        }

        if (activeCompetitionTab === "live") {
            const liveMatches = matches.filter(
                match => match.status === "live"
            );

            content.innerHTML = `
                <h3 class="content-heading">Live matches</h3>
                ${liveMatches.length
                    ? liveMatches.map(match =>
                        renderMatch(match, competition.id)
                    ).join("")
                    : `<p class="empty-message">No live matches right now.</p>`}
            `;
        }

        if (activeCompetitionTab === "standings") {
            content.innerHTML = `
                <h3 class="content-heading">Standings</h3>
                <p class="empty-message">
                    Standings will be calculated automatically when match results are available.
                </p>
            `;
        }

        if (activeCompetitionTab === "teams") {
            content.innerHTML = `
                <h3 class="content-heading">Teams</h3>
                <div class="teams-grid">
                    ${competition.teams.map((team, index) => `
                        <div class="team-card">
                            <span class="team-number">${index + 1}</span>
                            <strong>${escapeHTML(team.name)}</strong>
                        </div>
                    `).join("")}
                </div>
            `;
        }
    }

    document.getElementById("competition-tabs").addEventListener(
        "click",
        event => {
            const tab = event.target.closest("[data-tab]");
            if (!tab) return;

            activeCompetitionTab = tab.dataset.tab;
            renderCompetitionWorkspace();
        }
    );

    document.getElementById("back-to-competitions").addEventListener(
        "click",
        () => navigateTo("competitions")
    );

    // GLOBAL MATCHES

    function renderAllMatches() {
        const container = document.getElementById("all-matches-list");

        const competitions = getCompetitions();

        const allMatches = competitions.flatMap(competition =>
            (competition.matches || []).map(match => ({
                ...match,
                competitionName: competition.name,
                competitionId: competition.id
            }))
        );

        if (!allMatches.length) {
            container.innerHTML = `
                <div class="empty-state">
                    <h3>No matches yet</h3>
                    <p>Create a competition to generate fixtures.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = allMatches.map(match => `
            <div class="all-match-card">
                <p class="competition-meta">
                    ${escapeHTML(match.competitionName)}
                </p>
                ${renderMatch(match, match.competitionId)}
            </div>
        `).join("");
    }

    // MATCH ACTIONS

    function handleMatchAction(button) {
        const matchId = button.dataset.matchId;
        const competitionId = button.dataset.competitionId;
        const action = button.dataset.matchAction;

        const competition = getCompetitions().find(
            item => item.id === competitionId
        );

        if (!competition) return;

        const match = competition.matches.find(
            item => item.id === matchId
        );

        if (!match) return;

        if (action === "postpone" && match.status === "scheduled") {
            match.status = "postponed";
        }

        if (action === "restore" && match.status === "postponed") {
            match.status = "scheduled";
        }

        updateCompetition(competitionId, {
            matches: competition.matches
        });

        renderCompetitions();

        if (selectedCompetitionId === competitionId) {
            renderCompetitionWorkspace();
        }

        if (!document.getElementById("page-matches").classList.contains("hidden")) {
            renderAllMatches();
        }
    }

    competitionList.addEventListener("click", event => {
        const matchButton = event.target.closest("[data-match-action]");
        if (matchButton) {
            event.stopPropagation();
            handleMatchAction(matchButton);
            return;
        }

        const deleteButton = event.target.closest(
            "[data-competition-action='delete']"
        );

        if (deleteButton) {
            event.stopPropagation();

            if (!confirm("Delete this entire competition and its matches?")) {
                return;
            }

            deleteCompetition(deleteButton.dataset.competitionId);
            renderCompetitions();
            return;
        }

        const card = event.target.closest("[data-open-competition]");
        if (card) openCompetition(card.dataset.openCompetition);
    });

    competitionList.addEventListener("keydown", event => {
        if (event.key !== "Enter" && event.key !== " ") return;

        const card = event.target.closest("[data-open-competition]");
        if (!card) return;

        event.preventDefault();
        openCompetition(card.dataset.openCompetition);
    });

    document.getElementById("all-matches-list").addEventListener(
        "click",
        event => {
            const button = event.target.closest("[data-match-action]");
            if (button) handleMatchAction(button);
        }
    );

    document.getElementById("competition-tab-content").addEventListener(
        "click",
        event => {
            const button = event.target.closest("[data-match-action]");
            if (button) handleMatchAction(button);
        }
    );

    // CREATE COMPETITION

    form.addEventListener("submit", event => {
        event.preventDefault();

        const name = document.getElementById("competition-name").value.trim();
        const sport = document.getElementById("competition-sport").value;
        const format = document.getElementById("competition-format").value;
        const teamsText = document.getElementById("competition-teams").value;

        const matchesAtOnce = Number(
            document.getElementById("matches-at-once").value
        );

        const restDays = Number(
            document.getElementById("rest-days").value
        );

        const teamNames = teamsText
            .split("\n")
            .map(team => team.trim())
            .filter(Boolean);

        if (!name) {
            errorMessage.textContent = "Enter a competition name.";
            return;
        }

        if (teamNames.length < 2) {
            errorMessage.textContent = "Add at least 2 teams.";
            return;
        }

        if (new Set(teamNames.map(team => team.toLowerCase())).size !== teamNames.length) {
            errorMessage.textContent = "Team names must be unique.";
            return;
        }

        if (!Number.isInteger(matchesAtOnce) || matchesAtOnce < 1) {
            errorMessage.textContent = "Matches at once must be at least 1.";
            return;
        }

        const teams = teamNames.map((team, index) => ({
            id: crypto.randomUUID(),
            name: team,
            position: index + 1
        }));

        const competition = {
            id: crypto.randomUUID(),
            name,
            sport,
            format,
            teams,
            matchesAtOnce,
            restDays,
            status: "active",
            createdAt: new Date().toISOString(),
            matches: [],
            leaderboard: []
        };

        competition.matches = generateFixtures(competition);

        addCompetition(competition);

        form.reset();
        closeDialog();
        renderCompetitions();

        navigateTo("competitions");
    });

    renderCompetitions();
}