// Test the actual offline build, including a clean profile per character.
// The route uses input only. No teleports, scene edits, invulnerability or injected rewards.
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';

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
    const stats = await page.evaluate(({touch})=>{
      const g=window.__game, p=g.player, input=g.input;
      const jumps=[12.7,22.4,33.6,43,51.8,61,71.8,79.8,86,92,103.5,112.8,122.6,138,150,157,173,193,201];
      let hold=0,steps=0;
      const frameTypes=new Set();
      for(;steps<2000 && !p.isDead && g.state==='playing';steps++){
        input.keys.clear();
        if (p.x/32 >= jumps[0]) { jumps.shift(); hold=16; }
        if (touch) {
          input.touchRight=true; input.touchRun=true; input.touchJump=hold>0;
        } else {
          input.keys.set('ArrowRight',true); input.keys.set('Shift',true);
          if(hold>0) input.keys.set('ArrowUp',true);
        }
        hold--;
        g.testStep(1);
        if(steps%12===0) g.render();
        if(!Number.isFinite(p.x+p.y+g.camera.x+g.camera.y)) throw Error('Non-finite movement');
        if(!p.onGround) frameTypes.add(p.velY<0?'jump':'fall');
        if(p.onGround && p.groundDistance>0) frameTypes.add('run');
      }
      return {character:p.character,state:g.state,steps,lives:p.lives,coins:g.coinsThisLevel,tookHit:g.tookHitThisLevel,
        checkpoint:g.checkpointActive,wings:p.doubleJumpUnlocked,poses:[...frameTypes],x:p.x};
    },{touch});
    console.log(name,stats);
    assert.equal(stats.character,name.toLowerCase());
    assert.equal(stats.state,'level_complete');
    assert.ok(stats.lives>=3);
    assert.equal(stats.tookHit,false);
    assert.ok(stats.coins>=30 && stats.wings && stats.checkpoint);
    assert.equal(stats.poses.length,3);
    await page.reload();
    await page.waitForFunction(()=>window.__game);
    await page.evaluate(()=>window.__game.stop());
    await start();
    assert.equal(await page.evaluate(()=>window.__game.player.doubleJumpUnlocked),true);
    const idle = await page.evaluate(()=>{
      const g=window.__game;
      g.testStep(600);
      return [g.player.isDead,g.player.lives,g.player.x];
    });
    assert.deepEqual(idle,[false,3,96], 'The start must remain safe while the player learns the controls');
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
