import { capture } from '@flagstone-engine/cli';

/** M6 sprites (#76): the three callings side by side on the Cross, then a walk through Brinebarrow with its wights. */
export const m6Sprites = capture(async (c) => {
  await c.wait(1200);
  const spade = await c.bot('spade');
  const bell = await c.bot('bell');
  const sling = await c.bot('sling');
  await c.admin('callings:choose spade spade');
  await c.admin('callings:choose bell bell');
  await c.admin('callings:choose sling sling');
  await c.admin('teleport capture 24 30');
  await c.admin('teleport spade 22 30');
  await c.admin('teleport bell 23 31');
  await c.admin('teleport sling 25 31');
  await c.wait(1500);
  await c.shot('m6-callings', { clip: 'page' });
  c.expect(spade.find('bell') !== undefined && bell.find('sling') !== undefined, 'the three takers see each other');

  await c.admin('teleport capture 24 34 0 barrowtakers:brinebarrow');
  await c.wait(1800);
  c.record({ fps: 8 });
  await c.player.walkTo(24, 28);
  await c.wait(600);
  await c.stop('m6-walk');
  await c.admin('teleport capture 24 30 -1 barrowtakers:brinebarrow');
  await c.wait(1500);
  await c.shot('m6-brine-wights', { clip: 'page' });
});
