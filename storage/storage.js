
const STORAGE_KEY = "rcompete_competitions_v1";

export function getCompetitions() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch (error) {
        console.error("Could not read competitions:", error);
        return [];
    }
}

export function saveCompetitions(competitions) {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(competitions)
    );
}

export function addCompetition(competition) {
    const competitions = getCompetitions();

    competitions.push(competition);

    saveCompetitions(competitions);

    return competition;
}

export function updateCompetition(id, updates) {
    const competitions = getCompetitions();

    const updated = competitions.map(competition =>
        competition.id === id
            ? { ...competition, ...updates }
            : competition
    );

    saveCompetitions(updated);
    return updated;
}

export function deleteCompetition(id) {
    const competitions = getCompetitions().filter(
        competition => competition.id !== id
    );

    saveCompetitions(competitions);
    return competitions;
}
