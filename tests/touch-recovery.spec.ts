import { test, expect, type Page } from '@playwright/test';

test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, deviceScaleFactor: 3 });

async function boot(page: Page) {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__game);
}

async function center(page: Page, id: string) {
  const box = (await page.getByTestId(id).boundingBox())!;
  return { x: Math.round(box.x + box.width/2), y: Math.round(box.y + box.height/2) };
}

const input = (page: Page) => page.evaluate(() => {
  const i = (window as any).__game.input;
  return { left: i.left, right: i.right, down: i.down, run: i.run, jump: i.touchJump };
});
const neutral = { left:false, right:false, down:false, run:false, jump:false };

test('level starts behind quick settings, resumes after settings and rotation, saves controls', async ({page}) => {
  await boot(page);
  await page.getByRole('button',{name:/Figur Fiona/}).tap();
  await page.getByTestId('button-quick-settings').tap();
  await page.getByTestId('quick-buttons').tap();
  await page.getByTestId('button-level-0').tap();
  await expect(page.getByTestId('button-touch-left')).toBeVisible();
  await page.waitForFunction(() => (window as any).__game.levelFrame > 4);
  await page.evaluate(() => (window as any).__game.returnToTitle());
  await expect(page.getByTestId('quick-settings-panel')).toHaveCount(0);
  await page.getByTestId('button-quick-settings').tap();
  await page.evaluate(() => {
    const g = (window as any).__game;
    g.currentLevelIndex = 1;
    g.restartCurrentLevel();
  });
  await page.waitForFunction(() => (window as any).__game.levelFrame > 4);
  await expect(page.getByTestId('button-touch-left')).toBeVisible();
  await page.keyboard.down('ArrowLeft');
  await page.getByTestId('button-settings').tap();
  await expect(page.getByTestId('quality-buttons')).toHaveAttribute('aria-pressed','true');
  const frame = await page.evaluate(() => (window as any).__game.levelFrame);
  await page.getByTestId('quality-stick').tap();
  await expect(page.getByTestId('quality-stick')).toHaveAttribute('aria-pressed','true');
  expect(await page.evaluate(() => (window as any).__game.levelFrame)).toBe(frame);
  await page.getByTestId('settings-done').tap();
  await page.waitForFunction(last => (window as any).__game.levelFrame > last + 2,frame);
  expect(await input(page)).toEqual(neutral);
  await page.keyboard.up('ArrowLeft');
  await page.setViewportSize({width:390,height:844});
  await expect(page.getByTestId('portrait-overlay')).toBeVisible();
  await page.setViewportSize({width:844,height:390});
  await expect(page.getByTestId('touch-wheel')).toBeVisible();
  await page.evaluate(() => { const g=(window as any).__game; g.resize(0,0); });
  await page.waitForFunction(() => (window as any).__game.renderer.viewportW > 0 && !(window as any).__game.uiPaused);
  await page.reload();
  await page.waitForFunction(() => !!(window as any).__game);
  await page.getByTestId('button-quick-settings').tap();
  await expect(page.getByTestId('quick-stick')).toHaveAttribute('aria-pressed','true');
});

test('direction belongs to its finger, supports sliding and always releases on interruption', async ({page}) => {
  await boot(page);
  await page.getByTestId('button-quick-settings').tap();
  await page.getByTestId('quick-buttons').tap();
  await page.evaluate(() => (window as any).__game.startLevel(0));
  const pad=page.getByTestId('button-touch-left');
  await expect(pad).toBeVisible();
  const a=await center(page,'button-touch-left'), b=await center(page,'button-touch-right');
  await page.mouse.move(400,200);
  await page.mouse.down();
  await page.mouse.move(a.x,a.y);
  expect(await input(page)).toEqual(neutral);
  await page.mouse.up();
  await page.mouse.down();
  await expect(pad).toHaveAttribute('data-pressed','true');
  await page.mouse.move(b.x,b.y);
  expect(await input(page)).toEqual({...neutral,right:true});
  await page.mouse.move(400,200);
  expect(await input(page)).toEqual(neutral);
  await page.mouse.up();
  for(const event of ['pointercancel','lostpointercapture','blur','pagehide','visibilitychange']){
    await page.mouse.move(a.x,a.y);
    await page.mouse.down();
    await expect(pad).toHaveAttribute('data-pressed','true');
    await pad.evaluate((el,event)=>{
      if(event==='pointercancel'||event==='lostpointercapture')
        el.dispatchEvent(new PointerEvent(event,{pointerId:1,bubbles:true}));
      else (event==='visibilitychange'?document:window).dispatchEvent(new Event(event));
    },event);
    await expect(pad).toHaveAttribute('data-pressed','false');
    expect(await input(page)).toEqual(neutral);
    await page.mouse.up();
  }
  await page.mouse.down();
  await page.getByTestId('button-settings').evaluate((el:HTMLElement)=>el.click());
  await page.mouse.up();
  await page.getByTestId('settings-done').tap();
  await expect(pad).toHaveAttribute('data-pressed','false');
  expect(await input(page)).toEqual(neutral);
});

test('two thumbs can walk, sprint both ways, jump and cancel independently', async ({page,context,browserName})=>{
  test.skip(browserName!=='chromium','Native multi-touch via CDP');
  await boot(page);
  await page.evaluate(() => (window as any).__game.startLevel(0));
  await expect(page.getByTestId('touch-wheel')).toBeVisible();
  const c=await center(page,'touch-wheel'), j=await center(page,'button-touch-jump');
  const client=await context.newCDPSession(page);
  type Point={x:number;y:number;id:number};
  const touch=(type:'touchStart'|'touchEnd'|'touchMove'|'touchCancel',...touchPoints:Point[])=>
    client.send('Input.dispatchTouchEvent',{type,touchPoints});
  const thumb=(dx:number,dy=0)=>({id:1,x:c.x+dx,y:c.y+dy});
  const jump={id:2,...j};
  // A CDP acknowledgement can precede the browser's coalesced pointermove.
  const check = (expected: Partial<typeof neutral>) =>
    expect.poll(() => input(page), {intervals:[16,32,64]}).toEqual({...neutral, ...expected});
  await touch('touchStart',thumb(15));
  await check({right:true});
  await touch('touchMove',thumb(40));
  await check({right:true,run:true});
  await page.waitForFunction(() => (window as any).__game.player.isRunning);
  await touch('touchStart',thumb(40),jump);
  await check({right:true,run:true,jump:true});
  await touch('touchMove',thumb(-40),jump);
  await check({left:true,run:true,jump:true});
  await touch('touchEnd',thumb(-40));
  await check({jump:true});
  await touch('touchEnd');
  await touch('touchStart',thumb(40));
  await check({right:true,run:true});
  await touch('touchMove',thumb(0,32));
  await check({down:true});
  await touch('touchCancel');
  await check({});
  expect(await center(page,'touch-wheel')).toEqual(c);
});
