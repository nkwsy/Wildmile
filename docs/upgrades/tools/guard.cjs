// Only branch previews use the dev database. Production, master and one-off deployment URLs can use the
// production database, so refuse them.
module.exports = (base) => {
  const host = new URL(base).hostname;
  if (!/^wildmile-git-.+-urbanrivers\.vercel\.app$/.test(host) || /^wildmile-git-(master|main)-/.test(host))
    throw new Error(`Refusing ${host}: use a branch preview, https://wildmile-git-<branch>-urbanrivers.vercel.app`);
};
