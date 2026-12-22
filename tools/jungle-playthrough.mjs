// Test the actual offline build, including a clean profile per character.
// The recorded route uses input only. No teleports, scene edits, invulnerability or injected rewards.
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';

const routes = JSON.parse(readFileSync(new URL('./world-routes.json',import.meta.url),'utf8'));

const browser = await chromium.launch({executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
const url = pathToFileURL(process.argv[2] || 'dist-standalone/index.html').href;
const output = process.env.JUNGLE_CAPTURES;
if (output) mkdirSync(output,{recursive:true});
try {
  for (const [name,width,height,touch] of [
    ['Fiona',1280,720,false],['Lea',844,390,true],['Stephan',667,375,true],['Vio',1366,768,false],
  ]) {
    const errors = [];
    const page = await browser.newPage({ viewport:{width,height}, hasTouch:touch });
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',req=>{ if (/^https?:/.test(req.url())) errors.push(req.url()); });
    const capture = async tag => {
      if (output) await page.screenshot({path:output+'/'+name+'-'+tag+'.png'});
    };
    await page.goto(url);
    await page.waitForFunction(()=>window.__game);
    const select = page.getByTestId('hero-'+name.toLowerCase());
    await select.waitFor();
    await page.waitForTimeout(380);
    await capture('title');
    const start = async () => {
      if (await select.isVisible()) await (touch ? select.tap() : select.click());
      const level = page.locator('[aria-label^="Level 1:"]');
      await (touch ? level.tap() : level.click());
      await page.waitForFunction(()=>window.__game?.state==='playing');
    };
    await page.evaluate(()=>window.__game.stop());
    await start();
    await page.evaluate(()=>{const g=window.__game;g.testStep(30);g.render();});
    await page.getByTestId('level-intro-card').waitFor({state:'hidden',timeout:5000});
    const hud = await page.getByTestId('hud-bar').boundingBox();
    const menu = await page.getByRole('group',{name:'Schnellaktionen'}).boundingBox();
    assert.ok(hud && menu && hud.x+hud.width<=menu.x,'Status and buttons overlap');
    await capture('start');
    await page.addScriptTag({path:'tools/lib/route-bot.js'});
    const hero=name.toLowerCase();
    const stats = await page.evaluate(({touch,hero,route})=>{
      const g=window.__game, p0=g.player.lives;
      const bot=new RouteBot(g,{world:0,hero,mobile:touch,plan:route.jumps,boss:route.boss});
      const poses=new Set(), p=g.player;
      bot.run(()=>{
        if(bot.t%12===0){const r=bot.random;g.render();bot.random=r;}
        poses.add(p.onGround ? 'run' : p.velY<0 ? 'jump' : 'fall');
        return false;
      });
      const result={...bot.result,startLives:p0,tookHit:g.tookHitThisLevel,wings:p.doubleJumpUnlocked,poses:[...poses]};
      bot.release();
      return result;
    },{touch,hero,route:routes[1][hero]});
    console.log(name,stats);
    assert.equal(stats.hero,hero);
    assert.equal(stats.state,'level_complete');
    assert.ok(stats.lives>=stats.startLives);
    assert.equal(stats.tookHit,false);
    assert.ok(stats.coins>=30);
    assert.equal(stats.poses.length,3);
    await page.reload();
    await page.waitForFunction(()=>window.__game);
    await page.evaluate(()=>window.__game.stop());
    await start();
    assert.equal(await page.evaluate(()=>window.__game.player.doubleJumpUnlocked),stats.wings);
    const idle = await page.evaluate(()=>{
      const g=window.__game;
      g.testStep(600);
      return [g.player.isDead,g.player.lives,g.player.x];
    });
    assert.deepEqual(idle,[false,stats.startLives,96], 'The start must remain safe while the player learns the controls');
    if (touch) {
      // The DOM receives both edges before the next simulated tick.
      await page.getByTestId('button-touch-jump').tap();
      const tap = await page.evaluate(()=>{
        const g=window.__game;
        g.testStep(1);
        const rising=g.player.velY<0;
        g.testStep(1);
        return [rising,g.input.jumpPressed,g.input.jump];
      });
      assert.deepEqual(tap,[true,false,false], 'Quick tap must register once');
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally { await browser.close(); }
