
const app = document.getElementById("app");

async function loadCore() {
    try {
        const response = await fetch(
            new URL("./core.html", import.meta.url)
        );

        if (!response.ok) {
            throw new Error("Could not load the core page.");
        }

        const html = await response.text();

        app.innerHTML = html;

    } catch (error) {
        console.error("RCompete loading error:", error);

        app.innerHTML = `
            <div style="padding: 30px; color: white;">
                <h2>Something went wrong.</h2>
                <p>RCompete could not load. Please refresh the page.</p>
            </div>
        `;
    }
}

loadCore();
