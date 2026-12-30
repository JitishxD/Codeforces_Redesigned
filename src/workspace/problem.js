export function parseProblemPath(path) {
  const route = path.match(/^\/(?:problemset\/problem\/(\d+)|(?:group\/[\w-]+\/)?(?:contest|gym)\/(\d+)\/problem)\/([\w-]+)\/?$/);
  if (!route) return;
  const contest = route[1] || route[2];
  const index = route[3];
  return { contest, index, id: contest + index };
}
