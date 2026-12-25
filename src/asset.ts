/** Where a file from `public` ends up, wherever the game is hosted. */
export const asset = (path: string) => import.meta.env.BASE_URL + path.replace(/^\//, "");
