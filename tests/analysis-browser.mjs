// Run after starting tests/analysis-fixture.mjs. Never points at a hosted project.
import assert from "node:assert/strict";
import { join } from "node:path";
import { chromium } from "playwright-core";

const cases = {
  shadowboxing: ["Boxing_training",0,2,.9,{you:[.25,.25,.14,.749]}],
  bagwork: ["Boxing_Heavy_Bag_Analysis",0,2,.9,{you:[.56,.25,.23,.749],bag:[.46,.23,.12,.49]}],
  padwork: ["Thi2",0,3,.9,{you:[.59,.25,.17,.56],holder:[.29,.20,.16,.64],
    pad1:[.35,.40,.06,.16],pad2:[.41,.49,.04,.12]}],
  sparring: ["Muai",7.05,8.95,8.6,{you:[.26,.17,.11,.54],opponent:[.52,.17,.15,.54]}],
};
const mode = process.argv[2] || "bagwork";
const [filename,start,end,anchor,boxes] = cases[mode];
const source = process.env.DOJO_FIXTURES ? join(process.env.DOJO_FIXTURES,filename+".webm.mp4") : process.env.DOJO_TEST_BAG;
assert.ok(source && (mode === "bagwork" || process.env.DOJO_FIXTURES), "Set DOJO_FIXTURES to the licensed clip folder");
const browser = await chromium.launch({channel:"chrome",headless:true});
const base = "https://localhost:3067";
const page = await browser.newPage({ignoreHTTPSErrors:true, viewport:{width:1340,height:920}});
const uid = "8208c892-292a-432d-856d-dbc69a5b006f";
page.setDefaultTimeout(90000);
page.on("pageerror",e=>console.log(e.message.slice(0,140)));
page.on("response",r=>{ if (r.status()>=400) console.log(new URL(r.url()).pathname.split("/").at(-1),r.status()); });
const button = name => page.getByRole("button",{name,exact:true});
const screenshot = name => page.screenshot({path:"coverage/render/analysis-"+mode+"-"+name+".png"});
const encode = o => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now()/1000)+3600;
const access = [encode({alg:"HS256",typ:"JWT"}),encode({sub:uid,role:"authenticated",exp}),encode("isolated")].join(".");
try {
  await page.goto(base+"/app/analysis");
  await page.waitForURL("**/login");
  const cookie = {access_token:access,refresh_token:"isolated",expires_at:exp,token_type:"bearer",
    user:{id:uid,email:"demo@example.invalid",app_metadata:{provider:"email"}}};
  await page.context().addCookies([{url:base,name:"sb-127-auth-token",value:"base64-"+encode(cookie)}]);
  await page.goto(base+"/app");
  console.log(new URL(page.url()).pathname, (await page.locator("h1").allTextContents()).join(" "));
  {
    await page.getByText("Analyze Video",{exact:true}).click();
    await page.waitForSelector(".aw-modes");
    assert.equal(await page.getByRole("radio").count(),4);
    assert.equal(await page.locator('input[type="file"]').count(),0);
    assert.ok(await button("Continue").isDisabled());
    await screenshot("mode");
    await page.getByRole("radio").first().focus();
    await page.keyboard.press("Space");
    for(let i=0;i<Object.keys(cases).indexOf(mode);i++) await page.keyboard.press("ArrowRight");
    assert.ok(await page.locator('[value="'+mode+'"]').isChecked());
    await button("Continue").click();
    await page.locator('input[type="file"]').setInputFiles(source);
    await page.locator('[name="name"]').fill(mode+" review");
    await page.getByLabel("Start (s)",{exact:true}).fill(String(start));
    await page.getByLabel("End (s)",{exact:true}).fill(String(end));
    await button("Continue").click();
    await page.locator(".aw-people button").first().waitFor();
    await page.locator("video").first().evaluate((el,t) => { el.currentTime = t; },anchor);
    await page.locator('[aria-valuetext="0:0'+anchor.toFixed(2)+'"]').first().waitFor();
    await page.locator(".aw-people button").first().waitFor();
    const draw = async (role,box) => {
      await page.locator('.aw-roles [data-role="'+role+'"]').click();
      const rect = await page.locator(".aw-draw").boundingBox();
      const [x,y,w,h] = box;
      await page.mouse.move(rect.x+x*rect.width,rect.y+y*rect.height);
      await page.mouse.down();
      await page.mouse.move(rect.x+(x+w)*rect.width,rect.y+(y+h)*rect.height,{steps:8});
      await page.mouse.up();
    };
    for(const [role,box] of Object.entries(boxes)) await draw(role,box);
    await screenshot("selection");
    await button("Preview tracking").click();
    await page.locator('[name="confirm"]').check();
    await button("Start analysis").click();
    await page.waitForURL(/analysis\/[\da-f-]+$/);
  }
  const id = new URL(page.url()).pathname.split("/").at(-1);
  console.log(mode,"report ready for review");
  await page.waitForSelector(".ar-track");
  await page.waitForFunction(()=>document.querySelector("video")?.readyState >= 2);
  await page.waitForFunction(()=>document.querySelector(".ar-film canvas")?.getContext("2d").getImageData(
    0,0,document.querySelector("canvas").width,document.querySelector("canvas").height).data.some(n=>n>0));
  await screenshot("report");
  if (mode === "shadowboxing") {
    assert.equal(await page.locator(".ar-side .ar-list button").count(),0);
    assert.equal(await page.getByText("Contact among resolved attempts").count(),0);
    await button("Add event").click();
  } else {
    await page.locator(".ar-side .ar-list button").first().click();
  }
  const time = await page.locator("video").first().evaluate(v=>v.currentTime);
  console.log("Evidence pre-roll",time);
  await button("Next frame").click();
  await page.waitForFunction(t=>document.querySelector("video").currentTime>t,time);
  if (mode !== "shadowboxing") {
    await button("Correct").click();
    await page.locator('[name="Outcome"]').selectOption("likely_miss");
  }
  await button("Save correction").click();
  await page.getByText(/Revision 2/).first().waitFor();
  await page.reload();
  await page.getByText(/Revision [2-9]/).first().waitFor();
  assert.equal(await page.locator(".ar-opt input:checked").count(),0);
  await page.setViewportSize({width:375,height:812});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.locator(".ar-side .ar-list button").first().click();
  await page.waitForFunction(()=>document.querySelector("video")?.readyState >= 2);
  await page.locator(".ar-evidence h2").scrollIntoViewIfNeeded();
  await screenshot("mobile");
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.getByRole("link",{name:"Directory",exact:true}).last().click();
  await page.getByText("Open analysis",{exact:true}).first().waitFor();
  await page.getByText("View in Timeline",{exact:false}).first().click();
  await page.getByText("Open analysis",{exact:true}).first().click();
  await page.waitForSelector(".ar-track");
  assert.equal(new URL(page.url()).pathname,"/app/analysis/"+id);
  // Only the isolated fixture service at port 3068 receives this synthetic folder.
  const folder = crypto.randomUUID();
  await page.request.post("http://127.0.0.1:3068/rest/v1/folders", {
    data:{owner_id:uid,id:folder,name:"Review "+folder.slice(0,6),parent_id:null},
  });
  await page.goto(base+"/app/directory?video="+id);
  await button("Edit details").click();
  const renamed = "Reviewed "+folder.slice(0,6);
  await page.locator("dialog [name=name]").fill(renamed);
  await page.locator("dialog [name=folder]").selectOption(folder);
  await page.locator("dialog form").evaluate(f=>f.requestSubmit());
  await page.getByText("Open analysis",{exact:true}).first().click();
  await page.getByRole("heading",{name:renamed}).first().waitFor();
  await page.waitForSelector(".ar-track");
  await page.goto(base+"/app/directory");
  await page.getByLabel("Search Directory").fill(renamed);
  await page.getByLabel("Select "+renamed,{exact:true}).check();
  await button("Delete").click();
  await page.locator("dialog").getByRole("button",{name:"Delete",exact:true}).click();
  await page.locator("dialog").waitFor({state:"detached"});
  assert.equal((await page.request.get(base+"/api/analysis/"+id+"/state")).status(),404);
  console.log("Analysis browser checks passed.");
} catch(e) {
  console.log("Last page text", (await page.locator("main").innerText({timeout:2000}).catch(()=>"")).slice(0,550));
  await screenshot("failure");
  throw e;
} finally { await browser.close(); }
