const BASE_URL = "/api";

export class ApiClient {
  private static async request(endpoint: string, options: RequestInit = {}) {
    const config = {
      ...options,
      headers: {
        ...(options.body instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),
        ...options.headers,
      },
    };

    const response = await fetch(`${BASE_URL}${endpoint}`, config);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        errorData.error || `HTTP error! status: ${response.status}`,
      );
    }

    // SSE or empty responses
    if (
      response.status === 204 ||
      response.headers.get("Content-Type")?.includes("text/event-stream")
    ) {
      return response;
    }

    return response.json();
  }

  static get(endpoint: string) {
    return this.request(endpoint, { method: "GET" });
  }

  static post(endpoint: string, body?: any) {
    return this.request(endpoint, {
      method: "POST",
      body: body instanceof FormData ? body : JSON.stringify(body),
    });
  }

  static delete(endpoint: string) {
    return this.request(endpoint, { method: "DELETE" });
  }
}
