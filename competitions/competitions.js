
import {
    getCompetitions,
    addCompetition,
    updateCompetition,
    deleteCompetition
} from "../storage/storage.js";

import { generateFixtures } from "../matches/matches.js";

export async function initializeCompetitions() {

    const modalContainer = document.getElementById(
        "competition-modal-container"
    );

    const response = await fetch(
        new URL("./competitions.html", import.meta.url)
    );

    if (!response.ok) {
        throw new Error("Could not load the competition form.");
    }

    modalContainer.innerHTML = await response.text();

    const dialog = document.getElementById(
        "create-competition-dialog"
    );

    const form = document.getElementById(
        "create-competition-form"
    );

    const errorMessage = document.getElementById(
        "competition-form-error"
    );

    const competitionList = document.getElementById(
        "competitions-list"
    );

    const openButton = document.getElementById(
        "open-create-competition"
    );

    const dashboardCreateButton = document.getElementById(
        "dashboard-create-button"
    );

    const closeButton = document.getElementById(
        "close-create-dialog"
    );

    const cancelButton = document.getElementById(
        "cancel-create-dialog"
    );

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

        if (selectedPage) {
            selectedPage.classList.remove("hidden");
        }

        document.querySelectorAll(".nav-link").forEach(link => {
            link.classList.toggle(
                "active",
                link.dataset.page === page
            );
        });

        const titles = {
            dashboard: "Dashboard",
            competitions: "Competitions",
            matches: "Matches",
            leaderboard: "Leaderboard",
            settings: "Settings"
        };

        document.getElementById("page-title").textContent =
            titles[page] || "Dashboard";

        document.getElementById("current-page-name").textContent =
            titles[page] || "Dashboard";

        if (page === "matches") {
            renderAllMatches();
        }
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
            competitions.filter(
                competition => competition.status !== "deleted"
            ).length;

        document.getElementById("total-matches").textContent =
            competitions.reduce(
                (total, competition) =>
                    total + (competition.matches?.filter(
                        match => match.status === "completed"
                    ).length || 0),
                0
            );
    }

    // HTML SAFETY

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]);
    }

    // MATCH DISPLAY

    function renderMatch(match) {

        if (match.status === "bye") {
            return `
                <div class="match-row bye-match">
                    <div class="match-information">
                        <span class="match-round">Round ${match.round}</span>
                        <strong>${escapeHTML(match.homeTeamName)} — BYE</strong>
                    </div>
                    <span class="match-status">Advances automatically</span>
                </div>
            `;
        }

        if (match.status === "waiting") {
            return `
                <div class="match-row waiting-match">
                    <div class="match-information">
                        <span class="match-round">Round ${match.round}</span>
                        <strong>To be determined vs To be determined</strong>
                    </div>
                    <span class="match-status">Awaiting winners</span>
                </div>
            `;
        }

        const statusLabel = {
            scheduled: "Scheduled",
            postponed: "Postponed",
            completed: "Completed"
        };

        return `
            <div class="match-row ${match.status === "postponed" ? "postponed-match" : ""}">

                <div class="match-information">
                    <span class="match-round">
                        Round ${match.round}
                        ${match.batch ? `· Batch ${match.batch}` : ""}
                    </span>

                    <strong>
                        ${escapeHTML(match.homeTeamName)}
                        <span class="match-versus">vs</span>
                        ${escapeHTML(match.awayTeamName)}
                    </strong>
                </div>

                <span class="match-status">
                    ${statusLabel[match.status] || "Scheduled"}
                </span>

                <div class="match-actions">
                    ${match.status === "scheduled" ? `
                        <button
                            data-match-action="postpone"
                            data-match-id="${match.id}"
                            data-competition-id="${match.competitionId || ""}"
                        >
                            Postpone
                        </button>
                    ` : ""}

                    ${match.status === "postponed" ? `
                        <button
                            data-match-action="restore"
                            data-match-id="${match.id}"
                            data-competition-id="${match.competitionId || ""}"
                        >
                            Reschedule
                        </button>
                    ` : ""}
                </div>

            </div>
        `;
    }

    // COMPETITION DISPLAY

    function renderCompetitions() {

        const competitions = getCompetitions();

        updateStatistics(competitions);

        if (competitions.length === 0) {
            competitionList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">🏆</div>
                    <h3>No competitions yet</h3>
                    <p>
                        Create your first tournament and start
                        organizing your matches.
                    </p>
                </div>
            `;

            return;
        }

        competitionList.innerHTML = competitions.map(competition => {

            const matches = competition.matches || [];

            const completed = matches.filter(
                match => match.status === "completed"
            ).length;

            const postponed = matches.filter(
                match => match.status === "postponed"
            ).length;

            return `
                <article class="competition-card">

                    <div class="competition-card-header">
                        <div>
                            <h3>${escapeHTML(competition.name)}</h3>

                            <p class="competition-meta">
                                ${escapeHTML(competition.sport)}
                                ·
                                ${escapeHTML(competition.format)}
                            </p>
                        </div>

                        <span class="competition-status">
                            Active
                        </span>
                    </div>

                    <div class="competition-details">
                        <span>${competition.teams.length} teams</span>
                        <span>${matches.length} matches / fixtures</span>
                    </div>

                    <div class="competition-details">
                        <span>${completed} completed</span>
                        <span>${postponed} postponed</span>
                    </div>

                    <div class="competition-matches">
                        <h4>All matches</h4>

                        ${matches.length
                            ? matches.map(match => renderMatch({
                                ...match,
                                competitionId: competition.id
                            })).join("")
                            : "<p>No fixtures generated.</p>"
                        }
                    </div>

                    <div class="competition-actions">
                        <button
                            class="delete-competition"
                            data-competition-action="delete"
                            data-competition-id="${competition.id}"
                        >
                            Delete competition
                        </button>
                    </div>

                </article>
            `;
        }).join("");
    }

    // ALL MATCHES TAB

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
                    <div class="empty-icon">⚽</div>
                    <h3>No matches yet</h3>
                    <p>Create a competition to generate its fixtures.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = allMatches.map(match => `
            <div class="all-match-card">
                <p class="competition-meta">
                    ${escapeHTML(match.competitionName)}
                </p>
                ${renderMatch(match)}
            </div>
        `).join("");
    }

    // MATCH POSTPONEMENT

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

        if (!document.getElementById("page-matches").classList.contains("hidden")) {
            renderAllMatches();
        }
    }

    competitionList.addEventListener("click", event => {

        const matchButton = event.target.closest(
            "button[data-match-action]"
        );

        if (matchButton) {
            handleMatchAction(matchButton);
            return;
        }

        const deleteButton = event.target.closest(
            "button[data-competition-action='delete']"
        );

        if (deleteButton) {

            const id = deleteButton.dataset.competitionId;

            if (!confirm("Delete this entire competition and its matches?")) {
                return;
            }

            deleteCompetition(id);
            renderCompetitions();
        }
    });

    document.getElementById("all-matches-list").addEventListener(
        "click",
        event => {
            const button = event.target.closest(
                "button[data-match-action]"
            );

            if (button) {
                handleMatchAction(button);
            }
        }
    );

    // CREATE COMPETITION

    form.addEventListener("submit", event => {

        event.preventDefault();

        const name = document.getElementById(
            "competition-name"
        ).value.trim();

        const sport = document.getElementById(
            "competition-sport"
        ).value;

        const format = document.getElementById(
            "competition-format"
        ).value;

        const teamsText = document.getElementById(
            "competition-teams"
        ).value;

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

        if (new Set(teamNames.map(team => team.toLowerCase())).size
            !== teamNames.length) {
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

        // Automatically open the competitions tab.
        navigateTo("competitions");
    });

    renderCompetitions();
}
