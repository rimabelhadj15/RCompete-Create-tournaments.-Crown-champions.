
function createMatch(homeTeam, awayTeam, round, index, status = "scheduled") {
    return {
        id: crypto.randomUUID(),
        homeTeamId: homeTeam?.id || null,
        awayTeamId: awayTeam?.id || null,
        homeTeamName: homeTeam?.name || null,
        awayTeamName: awayTeam?.name || null,
        round,
        matchNumber: index + 1,
        status,
        homeScore: 0,
        awayScore: 0,
        events: [],
        scheduledDay: null
    };
}

export function generateLeagueFixtures(teams, matchesAtOnce, restDays) {
    const fixtures = [];

    let rotation = [...teams];

    if (rotation.length % 2 !== 0) {
        rotation.push(null);
    }

    const totalTeams = rotation.length;
    const totalRounds = totalTeams - 1;
    const matchesPerRound = totalTeams / 2;

    for (let round = 0; round < totalRounds; round++) {

        const roundMatches = [];

        for (let i = 0; i < matchesPerRound; i++) {

            const home = rotation[i];
            const away = rotation[totalTeams - 1 - i];

            if (home && away) {
                roundMatches.push(
                    createMatch(home, away, round + 1, i)
                );
            }
        }

        roundMatches.forEach((match, index) => {
            match.batch = Math.floor(index / matchesAtOnce) + 1;

            match.scheduledDay =
                round * (restDays + 1) + 1;

            fixtures.push(match);
        });

        // Keep the first team fixed and rotate the others.
        const fixed = rotation[0];
        const remaining = rotation.slice(1);

        remaining.unshift(remaining.pop());

        rotation = [fixed, ...remaining];
    }

    return fixtures;
}

export function generateKnockoutFixtures(teams) {
    const fixtures = [];

    let remainingTeams = teams.length;
    let round = 1;

    let currentTeams = [...teams];

    while (remainingTeams > 1) {

        const matchesThisRound = Math.floor(remainingTeams / 2);
        const hasBye = remainingTeams % 2 !== 0;

        for (let i = 0; i < matchesThisRound; i++) {

            const home = round === 1
                ? currentTeams[i * 2]
                : null;

            const away = round === 1
                ? currentTeams[i * 2 + 1]
                : null;

            fixtures.push(
                createMatch(
                    home,
                    away,
                    round,
                    i,
                    round === 1 ? "scheduled" : "waiting"
                )
            );
        }

        // A team without an opponent advances automatically.
        if (hasBye) {
            const byeTeam = round === 1
                ? currentTeams[currentTeams.length - 1]
                : null;

            fixtures.push({
                id: crypto.randomUUID(),
                homeTeamId: byeTeam?.id || null,
                awayTeamId: null,
                homeTeamName: byeTeam?.name || null,
                awayTeamName: null,
                round,
                matchNumber: matchesThisRound + 1,
                status: "bye",
                homeScore: 0,
                awayScore: 0,
                events: []
            });
        }

        remainingTeams = Math.ceil(remainingTeams / 2);
        currentTeams = [];
        round++;
    }

    return fixtures;
}

export function generateFixtures(competition) {

    if (competition.format === "league") {
        return generateLeagueFixtures(
            competition.teams,
            competition.matchesAtOnce,
            competition.restDays
        );
    }

    if (competition.format === "knockout") {
        return generateKnockoutFixtures(competition.teams);
    }

    return [];
}
