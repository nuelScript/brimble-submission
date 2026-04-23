import axios from "axios";

class CaddyService {
  private adminUrl = "http://caddy:2019/config";

  async addRoute(
    deploymentId: string,
    targetContainer: string,
    port: number = 3000,
  ) {
    const routeId = `route-${deploymentId}`;
    const payload = {
      match: [{ host: [`${deploymentId}.localhost`] }],
      handle: [
        {
          handler: "reverse_proxy",
          upstreams: [{ dial: `${targetContainer}:${port}` }],
          headers: {
            request: {
              set: {
                Host: ["{http.request.host}"],
                "X-Forwarded-Host": ["{http.request.host}"],
                "X-Forwarded-Proto": ["{http.request.scheme}"],
              },
            },
          },
        },
      ],
      terminal: true,
    };

    try {
      try {
        await axios.delete(`http://caddy:2019/id/${routeId}`);
      } catch (e) {}

      await axios.post(
        `http://caddy:2019/config/apps/http/servers/srv0/routes/0`,
        {
          "@id": routeId,
          ...payload,
        },
      );
    } catch (error: any) {
      console.error(
        "Failed to update Caddy config:",
        error.response?.data || error.message,
      );
      throw error;
    }
  }

  async removeRoute(deploymentId: string) {
    const routeId = `route-${deploymentId}`;
    try {
      await axios.delete(`http://caddy:2019/id/${routeId}`);
    } catch (error) {
      console.error(`Failed to remove Caddy route ${routeId}:`, error);
    }
  }
}

export const caddyService = new CaddyService();
