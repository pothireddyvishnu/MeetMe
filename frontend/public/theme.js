(() => {
    let saved;
    try {
        saved = localStorage.getItem("meetme-color-mode");
    } catch {}
    const systemMode = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    document.documentElement.dataset.theme = saved === "light" || saved === "dark" ? saved : systemMode;
})();
