export async function apiRequest(path, options = {}) {
    const timeout = AbortSignal.timeout(10_000);
    const response = await fetch("/api/v1" + path, {
        method: options.method ?? "GET",
        headers: options.body ? { "Content-Type": "application/json" } : undefined,
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal: options.signal ? AbortSignal.any([options.signal, timeout]) : timeout,
    });
    if (response.status === 204) return null;
    const data = await response.json();
    if (!response.ok) {
        const error = new Error(data.message);
        error.status = response.status;
        throw error;
    }
    return data;
}
