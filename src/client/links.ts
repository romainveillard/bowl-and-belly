/**
 * Where the app links out to. A fork can point these at its own pages, or
 * leave one out to drop its link everywhere.
 */
export const links: { repository?: string; issues?: string; support?: string } = {
  repository: "https://github.com/romainveillard/bowl-and-belly",
  // GitHub fills an issue form's fields from query parameters named by their id.
  issues: `https://github.com/romainveillard/bowl-and-belly/issues/new?template=bug_report.yml&version=${encodeURIComponent(APP_VERSION)}`,
  support: "https://ko-fi.com/romainveillard",
};
