import { moreProjects } from "../src/data/moreProjects";

const timeoutMs = 10_000;

for (const project of moreProjects) {
	for (const url of [
		project.url,
		...(project.source ? [project.source] : []),
	]) {
		try {
			const response = await fetch(url, {
				method: "HEAD",
				redirect: "follow",
				signal: AbortSignal.timeout(timeoutMs),
				headers: { "user-agent": "MoreProjectsLinkCheck/1.0" },
			});
			const status = response.status;
			const label = status >= 200 && status < 400 ? "OK" : "CHECK";
			console.log(`${label} ${status} ${url}`);
		} catch (error) {
			const reason = error instanceof Error ? error.message : String(error);
			console.log(`TRANSIENT ${url} (${reason})`);
		}
	}
}

console.log(
	"Link check complete. Network errors are informational and do not fail this script."
);
