/* Rose Street retro desktop - original code (MIT).
   A mid-2000s-style desktop: boot logo, welcome screen, blue taskbar with a green start button,
   desktop icons, Start button + menu, taskbar with clock, draggable/maximizable windows.
   No Microsoft logos, sounds or files - all drawing and code here is original.
   Shared by retro-pc/index.html (standalone page) and js/retro-pc.js (Papa's PC inside the 3D house). */
(function () {
  'use strict';
  var CSS = [
    '.rd{position:relative;width:100%;height:100%;overflow:hidden;background:#3d7ec8 center bottom / cover no-repeat;color:#000;font:12px "MS Sans Serif",Tahoma,"Segoe UI",Verdana,sans-serif;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:none}',
    '.rd *{box-sizing:border-box}',
    '.rd-icons{position:absolute;left:4px;top:4px;bottom:34px;display:grid;grid-auto-flow:column;grid-template-rows:repeat(auto-fill,76px);grid-auto-columns:80px;gap:2px 4px;align-content:start;z-index:1}',
    '.rd-ico{width:80px;height:76px;overflow:hidden;padding:3px 2px;display:flex;flex-direction:column;align-items:center;gap:2px;cursor:default;text-align:center;border:1px dotted transparent}',
    '.rd-ico .g{width:32px;height:32px;display:flex;align-items:center;justify-content:center;font-size:26px;line-height:1;filter:drop-shadow(1px 1px 0 rgba(0,0,0,.5))}',
    '.rd-ico .t{color:#fff;background:rgba(0,0,30,.62);padding:1px 4px;border-radius:2px;line-height:1.2;text-shadow:0 1px 0 #000,1px 0 0 #000,-1px 0 0 #000,0 0 2px #000;word-break:break-word}',
    '.rd-ico.sel{border-color:#fff}.rd-ico.sel .t{background:#000080}',
    '.rd-ico.sel .g{opacity:.75}',
    '.rd-task{position:absolute;left:0;right:0;bottom:0;height:30px;background:#c0c0c0;border-top:1px solid #fff;box-shadow:inset 0 1px 0 #dfdfdf;display:flex;align-items:center;gap:3px;padding:2px 3px;z-index:9000}',
    '.rd-btn{background:#c0c0c0;border:2px solid;border-color:#fff #404040 #404040 #fff;box-shadow:1px 1px 0 #000;font:inherit;color:#000;cursor:default;padding:0 6px}',
    '.rd-btn:active,.rd-btn.on{border-color:#404040 #fff #fff #404040;box-shadow:none;padding:1px 5px 0 7px}',
    '.rd-start{height:24px;font-weight:bold;display:flex;align-items:center;gap:4px;padding:0 7px}',
    '.rd-start .lg{display:inline-grid;grid-template-columns:1fr 1fr;gap:1px;width:15px;height:15px;transform:skewY(-8deg)}',
    '.rd-start .lg i{display:block}.rd-start .lg i:nth-child(1){background:#c00}.rd-start .lg i:nth-child(2){background:#e0a000}.rd-start .lg i:nth-child(3){background:#008000}.rd-start .lg i:nth-child(4){background:#0040c0}',
    '.rd-tasks{flex:1;display:flex;gap:3px;overflow:hidden;min-width:0}',
    '.rd-tb{height:24px;min-width:0;flex:0 1 150px;display:flex;align-items:center;gap:4px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font:inherit}',
    '.rd-tb.on{background:#e0e0e0;font-weight:bold}',
    '.rd-tray{height:24px;display:flex;align-items:center;padding:0 8px;border:1px solid;border-color:#808080 #fff #fff #808080;white-space:nowrap}',
    '.rd-menu{position:absolute;bottom:30px;left:2px;background:#c0c0c0;border:2px solid;border-color:#fff #404040 #404040 #fff;box-shadow:1px 1px 0 #000;display:none;z-index:9500;padding:2px;min-width:190px}',
    '.rd-menu.open{display:flex}',
    '.rd-menu .side{width:22px;background:linear-gradient(#000080,#1084d0);color:#fff;writing-mode:vertical-rl;transform:rotate(180deg);text-align:left;padding:6px 2px;font-weight:bold;letter-spacing:1px}',
    '.rd-menu .items{flex:1}',
    '.rd-mi{display:flex;align-items:center;gap:8px;padding:5px 18px 5px 8px;white-space:nowrap;position:relative}',
    '.rd-mi:hover,.rd-mi.hov{background:#000080;color:#fff}',
    '.rd-mi .g{width:22px;text-align:center;font-size:18px}',
    '.rd-mi.sep{border-top:1px solid #808080;border-bottom:1px solid #fff;height:0;padding:0;margin:3px 2px}',
    '.rd-mi .arr{margin-left:auto;padding-left:12px}',
    '.rd-sub{position:absolute;left:100%;bottom:-4px;background:#c0c0c0;color:#000;border:2px solid;border-color:#fff #404040 #404040 #fff;box-shadow:1px 1px 0 #000;display:none;padding:2px;min-width:180px}',
    '.rd-mi.open>.rd-sub{display:block}',
    '.rd-win{position:absolute;background:#c0c0c0;border:2px solid;border-color:#dfdfdf #000 #000 #dfdfdf;box-shadow:inset 1px 1px 0 #fff,inset -1px -1px 0 #808080,2px 2px 0 rgba(0,0,0,.35);display:flex;flex-direction:column;min-width:120px;min-height:60px}',
    '.rd-win.min{display:none}',
    '.rd-tt{height:20px;margin:2px;background:linear-gradient(90deg,#000080,#1084d0);color:#fff;font-weight:bold;display:flex;align-items:center;gap:4px;padding:0 2px 0 4px;cursor:default;touch-action:none}',
    '.rd-win.inactive .rd-tt{background:linear-gradient(90deg,#808080,#b5b5b5)}',
    '.rd-tt .g{font-size:13px}.rd-tt .n{flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}',
    '.rd-wb{width:22px;height:18px;padding:0;font:bold 11px Arial,sans-serif;line-height:14px;display:flex;align-items:center;justify-content:center;box-shadow:none}',
    '.rd-wb.x{margin-left:2px}',
    '.rd-body{flex:1;position:relative;margin:0 3px 3px;overflow:hidden;background:#c0c0c0}',
    '.rd-body iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#008080}',
    '.rd-cover{position:absolute;inset:0;z-index:50;display:none}',
    '.rd-win.moving .rd-cover{display:block}',
    '.rd-boot{position:absolute;inset:0;background:#000;color:#c8c8c8;font:14px/1.35 "Courier New",Courier,monospace;padding:10px 12px;z-index:9800;white-space:pre-wrap;overflow:hidden;cursor:pointer}',
    '.rd-boot .cur{animation:rdblink 1s steps(1) infinite}@keyframes rdblink{50%{opacity:0}}',
    '.rd-boot .skip{position:absolute;right:8px;bottom:6px;color:#777;font-size:11px}',
    '.rd-splash{position:absolute;inset:0;z-index:9700;background:#0a3d3d;display:none;align-items:center;justify-content:center}',
    '.rd-splash.on{display:flex}',
    '.rd-splash .box{background:#c0c0c0;border:2px solid;border-color:#fff #000 #000 #fff;padding:18px 26px;text-align:center;min-width:60%}',
    '.rd-splash .bar{height:14px;border:1px solid;border-color:#808080 #fff #fff #808080;margin-top:12px;overflow:hidden}',
    '.rd-splash .bar i{display:block;height:100%;width:0;background:repeating-linear-gradient(90deg,#000080 0 14px,transparent 14px 17px)}',
    '.rd-off{position:absolute;inset:0;background:#000;color:#e08020;font:16px/1.4 "Courier New",monospace;display:none;align-items:center;justify-content:center;text-align:center;z-index:9900;padding:20px}',
    '.rd-off.on{display:flex}',
    '.rd-dlg{padding:12px;display:flex;flex-direction:column;gap:10px;height:100%;overflow:auto}',
    '.rd-dlg .row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}',
    '.rd-in{flex:1;min-width:80px;font:inherit;padding:3px 4px;border:2px solid;border-color:#808080 #fff #fff #808080;background:#fff}',
    '.rd-inset{border:2px solid;border-color:#808080 #fff #fff #808080;background:#fff;position:relative;flex:1;min-height:80px}',
    '.rd-inset iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff}',
    '.rd-list{background:#fff;border:2px solid;border-color:#808080 #fff #fff #808080;overflow:auto;flex:1}',
    '.rd-list div{padding:5px 6px;border-bottom:1px solid #ddd;cursor:default}',
    '.rd-list div:hover{background:#000080;color:#fff}',
    /* ---- late-2000s glass look (original styling): see-through glass taskbar and windows, round start orb, search in the start menu ---- */
    '.rd{font:12px "Segoe UI",Tahoma,Verdana,sans-serif}',
    '.rd-icons{bottom:44px}',
    '.rd-ico .g{width:42px;height:42px;font-size:34px;filter:drop-shadow(0 3px 3px rgba(0,0,0,.5))}',
    '.rd-ico{border:1px solid transparent;border-radius:4px}.rd-ico .t{background:none;text-shadow:0 1px 2px #000,0 0 4px rgba(0,0,0,.8);font-size:11px}',
    '.rd-ico:hover{background:rgba(160,210,255,.18);border-color:rgba(190,225,255,.45)}',
    '.rd-ico.sel{background:linear-gradient(rgba(170,215,255,.45),rgba(110,170,240,.35));border-color:rgba(200,230,255,.8);box-shadow:inset 0 0 0 1px rgba(255,255,255,.35)}.rd-ico.sel .t{background:none}',
    '.rd-task{height:40px;padding:0 4px 0 0;gap:4px;border:0;border-top:1px solid rgba(255,255,255,.35);background:linear-gradient(rgba(70,100,140,.55),rgba(15,30,55,.78) 50%,rgba(5,15,35,.85));-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 -2px 8px rgba(0,0,0,.25)}',
    '.rd-btn{background:linear-gradient(#fdfdfd,#e8e8e8 50%,#dcdcdc 51%,#e9e9e9);border:1px solid #8e8f8f;border-radius:3px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.7);padding:3px 12px;color:#000}',
    '.rd-btn:hover{background:linear-gradient(#eaf6fd,#d9f0fc 50%,#bee6fd 51%,#a7d9f5);border-color:#3c7fb1}',
    '.rd-btn:active,.rd-btn.on{background:linear-gradient(#e5f4fc,#c4e5f6 50%,#98d1ef 51%,#68b3db);border-color:#2c628b;padding:3px 12px}',
    '.rd-start{width:46px;height:40px;margin:0 2px 0 4px;padding:0;border:0;border-radius:0;background:none;box-shadow:none;display:flex;align-items:center;justify-content:center;overflow:visible}',
    '.rd-start:hover,.rd-start.on,.rd-start:active{background:none;border:0;padding:0;box-shadow:none}',
    '.rd-start .lg{position:relative;width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;transform:none;font-size:19px;font-style:normal;background:radial-gradient(circle at 50% 110%,#7fe0ff 0,#2a8fd6 35%,#0d3f8a 70%,#082a5c);border:1px solid rgba(10,20,40,.9);box-shadow:inset 0 0 0 1px rgba(160,220,255,.55),0 0 6px rgba(80,170,255,.35);filter:none;transition:box-shadow .2s}',
    '.rd-start .lg:after{content:"";position:absolute;left:4px;right:4px;top:2px;height:46%;border-radius:50% 50% 45% 45%;background:linear-gradient(rgba(255,255,255,.7),rgba(255,255,255,.08))}',
    '.rd-start:hover .lg,.rd-start.on .lg{box-shadow:inset 0 0 0 1px rgba(190,235,255,.8),0 0 14px 3px rgba(110,200,255,.75)}',
    '.rd-start.on .lg{background:radial-gradient(circle at 50% 110%,#9ff0ff 0,#3aa6ea 35%,#1258b0 70%,#0a3672)}',
    '.rd-tb{height:34px;margin-top:0;color:#fff;border:1px solid rgba(0,0,0,.55);border-radius:3px;background:linear-gradient(rgba(255,255,255,.18),rgba(255,255,255,.06) 50%,rgba(0,0,0,.08) 51%,rgba(255,255,255,.1));box-shadow:inset 0 0 0 1px rgba(255,255,255,.22);text-shadow:0 1px 2px #000}',
    '.rd-tb:hover{background:linear-gradient(rgba(140,200,255,.4),rgba(100,170,240,.2) 50%,rgba(60,130,220,.25) 51%,rgba(110,180,255,.35))}',
    '.rd-tb.on{font-weight:normal;background:linear-gradient(rgba(180,220,255,.45),rgba(120,180,240,.3) 50%,rgba(80,150,230,.35) 51%,rgba(130,190,255,.45));box-shadow:inset 0 0 0 1px rgba(255,255,255,.4),inset 0 0 8px rgba(160,220,255,.5)}',
    '.rd-tray{height:40px;border:0;background:none;box-shadow:none;color:#fff;padding:0 10px;display:flex;flex-direction:column;justify-content:center;align-items:center;line-height:1.25;font-size:11px;text-shadow:0 1px 2px #000;border-left:1px solid rgba(255,255,255,.12)}',
    '.rd-menu{bottom:40px;left:2px;padding:7px;flex-direction:row;gap:6px;border:1px solid rgba(0,0,0,.7);border-radius:7px 7px 0 0;background:linear-gradient(rgba(95,135,190,.93),rgba(25,48,85,.96));-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:inset 0 0 0 1px rgba(255,255,255,.35),0 4px 18px rgba(0,0,0,.55);min-width:0;max-height:calc(100% - 46px)}',
    '.rd-menu .left{width:230px;display:flex;flex-direction:column;background:#fff;border:1px solid rgba(0,0,0,.55);border-radius:4px;box-shadow:0 0 0 1px rgba(255,255,255,.4);min-height:0}',
    '.rd-menu .items{flex:1;background:#fff;padding:4px;overflow:auto;border-radius:4px 4px 0 0}',
    '.rd-menu .res{display:none;flex:1;background:#fff;padding:4px;overflow:auto}',
    '.rd-menu.searching .items{display:none}.rd-menu.searching .res{display:block}',
    '.rd-menu .res .none{padding:10px;color:#777;font-style:italic}',
    '.rd-menu .res .hd{padding:4px 6px 2px;color:#1e395b;font-weight:bold;border-bottom:1px solid #dbe4ee;margin-bottom:2px}',
    '.rd-menu .srch{margin:0;padding:6px;border-top:1px solid #e1e6ec;background:linear-gradient(#f3f6fa,#e4eaf1);border-radius:0 0 4px 4px}',
    '.rd-menu .srch input{width:100%;box-sizing:border-box;height:24px;padding:2px 8px;border:1px solid #9aaec7;border-radius:3px;font:italic 12px "Segoe UI",Tahoma,sans-serif;outline:none;background:#fff;color:#000}',
    '.rd-menu .srch input:focus{font-style:normal;border-color:#3d7bad;box-shadow:0 0 3px rgba(61,123,173,.6)}',
    '.rd-menu .side{width:138px;writing-mode:horizontal-tb;transform:none;background:none;padding:2px 2px;display:flex;flex-direction:column;align-items:stretch;gap:2px;font:12px "Segoe UI",Tahoma,sans-serif;letter-spacing:0;color:#fff;text-shadow:0 1px 2px #000}',
    '.rd-menu .side .av{align-self:center;width:52px;height:52px;margin:0 0 4px;border-radius:6px;border:2px solid rgba(255,255,255,.85);background:linear-gradient(#ffe8b0,#f3b65a);display:flex;align-items:center;justify-content:center;font-size:34px;text-shadow:none;box-shadow:0 2px 6px rgba(0,0,0,.5)}',
    '.rd-menu .side .nm{align-self:center;font-weight:bold;font-size:13px;margin-bottom:6px}',
    '.rd-menu .side .q{padding:6px 8px;border:1px solid transparent;border-radius:3px;cursor:default;white-space:nowrap}',
    '.rd-menu .side .q:hover{border-color:rgba(255,255,255,.45);background:linear-gradient(rgba(255,255,255,.28),rgba(255,255,255,.08))}',
    '.rd-menu .side .off{margin-top:auto;align-self:flex-end;padding:4px 12px;border:1px solid rgba(0,0,0,.6);border-radius:3px;background:linear-gradient(#e0816f,#c2432b 50%,#a93019 51%,#c4503a);box-shadow:inset 0 0 0 1px rgba(255,255,255,.35);cursor:default}',
    '.rd-menu .side .off:hover{background:linear-gradient(#f0a090,#d55a40 50%,#bd3b22 51%,#d6654c)}',
    '.rd-mi{padding:5px 18px 5px 6px;color:#1e1e1e;border:1px solid transparent;border-radius:3px}',
    '.rd-mi:hover,.rd-mi.hov,.rd-mi.open{color:#000;background:linear-gradient(#f2f8fd,#dcecfc);border-color:#a8d0f3}',
    '.rd-mi .g{font-size:20px}',
    '.rd-mi.sep{border:0;border-top:1px solid #e1e6ec;border-radius:0;margin:4px 6px}',
    '.rd-menu .rd-mi{flex-wrap:wrap}.rd-menu .rd-mi>span:nth-child(2){flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis}.rd-menu .rd-mi>.g,.rd-menu .rd-mi>.arr{flex:none}'+
    '.rd-menu .rd-mi.open{background:none;border-color:transparent}.rd-menu .rd-mi.open>.arr{transform:rotate(90deg)}',
    '.rd-sub{position:static;flex-basis:100%;background:none;border:0;border-left:1px dotted #b9c7d8;border-radius:0;box-shadow:none;padding:2px 0 2px 6px;margin:4px 0 0 12px;color:#000;min-width:0}',
    '.rd-sub .rd-mi{padding:4px 8px 4px 4px}.rd-sub .rd-mi .g{font-size:16px}',
    '.rd-win{background:linear-gradient(rgba(170,205,240,.72),rgba(120,165,215,.72));-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);border:1px solid rgba(0,0,0,.65);border-radius:7px 7px 4px 4px;padding:0 6px 6px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.55),0 6px 22px rgba(0,0,0,.5)}',
    '.rd-win.inactive{background:linear-gradient(rgba(205,220,235,.6),rgba(180,198,218,.6));box-shadow:inset 0 0 0 1px rgba(255,255,255,.45),0 3px 12px rgba(0,0,0,.35)}',
    '.rd-tt{height:28px;margin:0 -2px;padding:0 0 0 4px;background:none;border-radius:6px 6px 0 0;color:#000;font:13px "Segoe UI",Tahoma,sans-serif;text-shadow:0 0 8px #fff,0 0 4px #fff,0 0 2px #fff}',
    '.rd-win.inactive .rd-tt{background:none;color:#444}',
    '.rd-tt .g{font-size:15px}',
    '.rd-wb{width:26px;height:18px;align-self:flex-start;margin:0;border:1px solid rgba(0,0,0,.55);border-top:0;border-radius:0;background:linear-gradient(rgba(255,255,255,.55),rgba(255,255,255,.2) 50%,rgba(150,180,215,.25) 51%,rgba(255,255,255,.35));color:#1e2d40;font:bold 11px "Segoe UI",Tahoma,sans-serif;padding:0;box-shadow:inset 0 0 0 1px rgba(255,255,255,.5);text-shadow:0 0 3px #fff}',
    '.rd-wb:first-of-type{border-bottom-left-radius:4px}',
    '.rd-wb:hover{background:linear-gradient(#bfe7ff,#79c6f5 50%,#3ea0e4 51%,#8ad3ff);color:#fff;text-shadow:0 0 3px #000}',
    '.rd-wb.x{width:44px;margin-left:0;border-bottom-right-radius:4px;background:linear-gradient(#e9a99c,#d47766 50%,#c0432c 51%,#d98068);color:#fff;text-shadow:0 0 2px #000}',
    '.rd-wb.x:hover{background:linear-gradient(#ffb6a6,#f0806a 50%,#e0401f 51%,#ff8a6a);box-shadow:inset 0 0 0 1px rgba(255,255,255,.5),0 0 8px rgba(255,90,60,.8)}',
    '.rd-body{margin:0;background:#f0f0f0;border:1px solid rgba(0,0,0,.5);box-shadow:0 0 0 1px rgba(255,255,255,.45)}',
    '.rd-in{border:1px solid #abadb3;border-radius:2px;padding:4px 5px}',
    '.rd-inset,.rd-list{border:1px solid #abadb3}',
    '.rd-list div:hover{background:#cce8ff;color:#000}',
    '.rd-boot{background:#000;flex-direction:column;align-items:center;justify-content:center;gap:26px;white-space:normal}',
    '.rd-boot .orb{width:70px;height:70px;border-radius:50%;background:radial-gradient(circle at 50% 110%,#7fe0ff 0,#2a8fd6 35%,#0d3f8a 70%,#082a5c);display:flex;align-items:center;justify-content:center;font-size:34px;animation:rdglow 1.8s ease-in-out infinite;position:relative}',
    '.rd-boot .orb:after{content:"";position:absolute;left:8px;right:8px;top:4px;height:45%;border-radius:50%;background:linear-gradient(rgba(255,255,255,.6),rgba(255,255,255,0))}',
    '@keyframes rdglow{0%,100%{box-shadow:0 0 10px 2px rgba(80,170,255,.35)}50%{box-shadow:0 0 34px 10px rgba(110,200,255,.8)}}',
    '.rd-boot .logo{font:300 22px "Segoe UI",Tahoma,sans-serif;color:#dfe9f5;letter-spacing:1px;text-align:center}',
    '.rd-splash{background:radial-gradient(ellipse at 50% 120%,#3e9ad8 0,#16508f 45%,#0b2d57 100%)}',
    '.rd-splash .box{background:none;border:0;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.6);display:flex;flex-direction:column;align-items:center;gap:14px}',
    '.rd-splash .bar{display:none}',
    '.rd-splash .spin{width:30px;height:30px;border-radius:50%;border:3px solid rgba(255,255,255,.2);border-top-color:#9fe0ff;animation:rdspin 1s linear infinite}',
    '@keyframes rdspin{to{transform:rotate(360deg)}}',
    '.rd-off{background:radial-gradient(ellipse at 50% 120%,#3e9ad8 0,#16508f 45%,#0b2d57 100%);color:#fff;font:15px "Segoe UI",Tahoma,sans-serif}',
    '@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.rd-win{background:linear-gradient(#b4d0ee,#8fb3dc)}.rd-task{background:linear-gradient(#3b5478,#0e1c33)}.rd-menu{background:linear-gradient(#5b7fae,#1e3760)}}',
    '.rd-pers{position:absolute;inset:0;overflow:auto;padding:10px 12px;color:#1e1e1e}',
    '.rd-pers .hd{font-size:14px;color:#1e395b;margin:4px 0 8px;font-weight:600}',
    '.rd-pers .th{display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:8px;margin-bottom:10px}',
    '.rd-pers .wp{display:flex;flex-direction:column;align-items:center;gap:4px;padding:5px;font-size:11px}',
    '.rd-pers .wp i{display:block;width:100%;aspect-ratio:16/9;background:#4f8ff0 center/cover;border:1px solid rgba(0,0,0,.35);border-radius:2px}',
    '.rd-pers .wp.on{border-color:#2c628b;background:linear-gradient(#e5f4fc,#c4e5f6);box-shadow:0 0 0 2px #6fb3e0}',
    '.rd-pers .row{display:flex;gap:8px;flex-wrap:wrap}.rd-pers .note{font-size:11px;color:#666;margin:6px 0 12px}',
    '.rd-pers label{display:flex;align-items:center;gap:8px;margin:6px 0}',
    '.rd-gadget{position:absolute;right:14px;top:12px;width:110px;height:110px;z-index:1;filter:drop-shadow(0 4px 6px rgba(0,0,0,.45));pointer-events:none}',
    '.rd-gadget canvas{width:100%;height:100%}',
    '.rd.has-gadget .rd-icons{right:136px}',
    '.rd-ctx{position:absolute;display:none;z-index:9550;min-width:180px;padding:3px;background:#f5f6f7;border:1px solid #979797;border-radius:3px;box-shadow:2px 3px 8px rgba(0,0,0,.4)}',
    '.rd-ctx.open{display:block}.rd-ctx .rd-mi{padding:6px 14px 6px 4px}',
    '.rd.compact .rd-gadget{width:78px;height:78px;right:8px;top:8px}.rd.compact.has-gadget .rd-icons{right:90px}',
    '.rd-notes,.rd-paint{position:absolute;inset:0;display:flex;flex-direction:column}',
    '.rd-notes .bar,.rd-paint .bar{display:flex;gap:5px;align-items:center;flex-wrap:wrap;padding:5px;background:linear-gradient(#fafbfd,#e3e9f1);border-bottom:1px solid #b9c6d6}',
    '.rd-notes .bar .rd-btn,.rd-paint .bar .rd-btn{padding:2px 8px}.rd-paint .bar .rd-btn.on{border-color:#2c628b;background:linear-gradient(#e5f4fc,#98d1ef)}',
    '.rd-notes .st{margin-left:auto;color:#666;font-size:11px}',
    '.rd-notes textarea{flex:1;border:0;resize:none;outline:none;padding:10px 12px;font:15px/1.45 Consolas,"Courier New",monospace;background:#fff;color:#111}',
    '.rd-paint .pal{display:flex;flex-wrap:wrap;gap:3px}.rd-paint .sw{width:20px;height:20px;padding:0;border:1px solid #666;border-radius:3px;cursor:pointer}.rd-paint .sw.on{outline:2px solid #2c628b;outline-offset:1px}',
    '.rd-paint select{font:inherit;padding:1px 2px}',
    '.rd-paint .cv{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;background:#8f9db0;padding:6px}',
    '.rd-paint canvas{max-width:100%;max-height:100%;aspect-ratio:1000/640;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.4);touch-action:none;cursor:crosshair}',
    '.rd-calc{position:absolute;inset:0;display:flex;flex-direction:column;padding:8px;gap:8px;background:linear-gradient(#e9eef5,#d5dde8);outline:none}',
    '.rd-calc .scr{background:linear-gradient(#f4f9ee,#dfe9d3);border:1px solid #8a9a7a;border-radius:3px;padding:4px 8px;text-align:right;font-family:Consolas,monospace}',
    '.rd-calc .ex{height:14px;font-size:11px;color:#556}.rd-calc .v{font-size:26px;overflow:hidden;white-space:nowrap}',
    '.rd-calc .keys{flex:1;display:grid;grid-template-columns:repeat(4,1fr);gap:5px}.rd-calc .keys .rd-btn{font-size:17px;padding:0}',
    '.rd-calc .keys .z{grid-column:span 2}.rd-calc .keys .op,.rd-calc .keys .eq{background:linear-gradient(#fdf2d8,#f5d58f 50%,#efc56a 51%,#f5d68e);border-color:#b48a2c}',
    '.rd.compact{font-size:13px}.rd.compact .rd-icons{right:4px;grid-auto-flow:row;grid-template-rows:none;grid-auto-rows:74px;grid-template-columns:repeat(auto-fill,76px);overflow-y:auto;overscroll-behavior:contain}.rd.compact .rd-ico{width:76px;height:74px}.rd.compact .rd-mi{padding:10px 16px 10px 8px}.rd.compact .rd-wb{width:28px;height:24px;font-size:13px}.rd.compact .rd-start{height:40px}.rd.compact .rd-wb{width:30px;height:22px}.rd.compact .rd-wb.x{width:46px}.rd.compact .rd-menu .left{width:200px}.rd.compact .rd-menu .side{width:118px}'
  ].join('\n');

  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function on(e, t, f, o) { e.addEventListener(t, f, o); return e; }

  var APPS = [
    { id: 'blocks', name: 'Block Drop', glyph: '🧱', url: 'games/blocks.html', group: 'games' },
    { id: 'solitaire', name: 'Solitaire', glyph: '🃏', url: 'games/solitaire.html', group: 'games' },
    { id: 'mines', name: 'Mines', glyph: '💣', url: 'games/mines.html', group: 'games' },
    { id: 'skifree', name: 'SkiFree', glyph: '⛷️', url: 'skifree.html', group: 'games' },
    { id: 'snake', name: 'Snake', glyph: '🐍', url: 'games/snake.html', group: 'games' },
    { id: 'breakout', name: 'Breakout', glyph: '🏓', url: 'games/breakout.html', group: 'games' },
    { id: 'pinball', name: 'Pinball', glyph: '🎯', url: 'games/pinball.html', group: 'games' },
    { id: 'bowling', name: 'Bowling', glyph: '🎳', url: 'games/bowling.html', group: 'games' },
    { id: 'invaders', name: 'Space Raiders', glyph: '👾', url: 'games/invaders.html', group: 'games' },
    { id: 'keen', name: 'Commander Keen', glyph: '🚀', url: 'dos.html?g=keen', group: 'games' },
    { id: 'wolf', name: 'Wolfenstein 3D', glyph: '🔫', url: 'dos.html?g=wolf', group: 'games' },
    { id: 'freedos', name: 'FreeDOS PC (v86)', glyph: '🖥️', url: 'v86.html', group: 'dos' },
    { id: 'dosgames', name: 'DOS Games (js-dos)', glyph: '🕹️', app: 'dosgames', group: 'dos' },
    { id: 'mine', name: 'My Programs', glyph: '💾', app: 'mine', group: 'dos' },
    { id: 'ss', name: 'Screensavers', glyph: '🌌', app: 'ss', group: 'tools' },
    { id: 'personal', name: 'Personalize', glyph: '🎨', app: 'personal', group: 'tools' },
    { id: 'notes', name: 'Notes', glyph: '📝', app: 'notes', group: 'acc' },
    { id: 'paint', name: 'Paint', glyph: '🖌️', app: 'paint', group: 'acc' },
    { id: 'calc', name: 'Calculator', glyph: '🧮', app: 'calc', group: 'acc' },
    { id: 'web', name: 'Web Browser', glyph: '🌐', app: 'browser', group: 'net' },
    { id: 'wayback', name: 'Wayback Machine', glyph: '🕰️', app: 'wayback', group: 'net' },
    { id: 'credits', name: 'Credits & Licenses', glyph: '📄', url: 'credits.html', group: 'tools' }
  ];

  // Original 2000s-style wallpaper: deep blue sky, soft streaky clouds and a bright rolling green hill with one tree.
  // Painted here so the desktop has a default picture without shipping a photo.
  function mountainWallpaper() {
    var c = document.createElement('canvas'); c.width = 1280; c.height = 720;
    var g = c.getContext('2d');
    var sky = g.createLinearGradient(0, 0, 0, 520);
    sky.addColorStop(0, '#1f5fd6'); sky.addColorStop(0.5, '#4f8ff0'); sky.addColorStop(1, '#b9d8fb');
    g.fillStyle = sky; g.fillRect(0, 0, 1280, 720);
    function wisp(x, y, w, hgt, a) {
      var r = g.createRadialGradient(x, y, 0, x, y, w); r.addColorStop(0, 'rgba(255,255,255,' + a + ')'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.save(); g.translate(x, y); g.scale(1, hgt / w); g.translate(-x, -y); g.fillStyle = r; g.beginPath(); g.arc(x, y, w, 0, 7); g.fill(); g.restore();
    }
    [[240, 120, 260, 46, .75], [520, 90, 200, 34, .6], [930, 150, 300, 50, .7], [1130, 80, 180, 30, .55], [700, 210, 240, 36, .5], [160, 250, 180, 30, .45], [1050, 280, 220, 32, .45]].forEach(function (w) { wisp.apply(null, w); });
    // far hill
    var far = g.createLinearGradient(0, 420, 0, 620); far.addColorStop(0, '#5fae3c'); far.addColorStop(1, '#2f7d22');
    g.fillStyle = far; g.beginPath(); g.moveTo(0, 520); g.bezierCurveTo(260, 450, 520, 470, 760, 500); g.bezierCurveTo(980, 525, 1140, 480, 1280, 470); g.lineTo(1280, 720); g.lineTo(0, 720); g.fill();
    // main hill with a sunlit crest
    var hill = g.createLinearGradient(0, 430, 0, 720); hill.addColorStop(0, '#9ad34a'); hill.addColorStop(0.35, '#6cb830'); hill.addColorStop(1, '#2f7f1d');
    g.fillStyle = hill; g.beginPath(); g.moveTo(0, 600); g.bezierCurveTo(300, 470, 600, 440, 860, 520); g.bezierCurveTo(1040, 575, 1160, 600, 1280, 590); g.lineTo(1280, 720); g.lineTo(0, 720); g.fill();
    var rim = g.createLinearGradient(0, 440, 0, 540); rim.addColorStop(0, 'rgba(230,255,170,.55)'); rim.addColorStop(1, 'rgba(230,255,170,0)');
    g.fillStyle = rim; g.beginPath(); g.moveTo(0, 600); g.bezierCurveTo(300, 470, 600, 440, 860, 520); g.bezierCurveTo(600, 470, 300, 500, 0, 640); g.fill();
    // grass texture
    for (var k = 0; k < 2200; k++) { var x = Math.random() * 1280, y = 470 + Math.random() * 250; g.fillStyle = Math.random() < .5 ? 'rgba(20,90,10,.18)' : 'rgba(200,255,120,.14)'; g.fillRect(x, y, 1.5, 3 + Math.random() * 3); }
    // a lone tree on the crest
    g.fillStyle = '#4a3418'; g.fillRect(926, 470, 7, 50);
    g.fillStyle = '#2f6e1e'; [[930, 452, 34], [906, 466, 24], [954, 466, 24], [930, 432, 22]].forEach(function (b) { g.beginPath(); g.arc(b[0], b[1], b[2], 0, 7); g.fill(); });
    g.fillStyle = 'rgba(160,220,90,.35)'; g.beginPath(); g.arc(922, 440, 16, 0, 7); g.fill();
    return c.toDataURL('image/jpeg', 0.85);
  }

  // Original late-2000s-style wallpaper: deep blue glow with soft light ribbons and bokeh.
  // Painted here so the desktop has a default picture without shipping a photo.
  function ribbonWallpaper() {
    var c = document.createElement('canvas'); c.width = 1280; c.height = 720;
    var g = c.getContext('2d');
    var bg = g.createRadialGradient(760, 760, 40, 640, 420, 900);
    bg.addColorStop(0, '#5fd0ff'); bg.addColorStop(0.25, '#1f7fd0'); bg.addColorStop(0.6, '#0d3f86'); bg.addColorStop(1, '#061a3d');
    g.fillStyle = bg; g.fillRect(0, 0, 1280, 720);
    g.globalCompositeOperation = 'lighter';
    // light ribbons
    function ribbon(y0, amp, w, a, ph) {
      for (var k = 0; k < 26; k++) {
        g.strokeStyle = 'rgba(150,220,255,' + (a * (1 - k / 26)) + ')'; g.lineWidth = w * (1 - k / 30);
        g.beginPath();
        for (var x = -20; x <= 1300; x += 20) { var y = y0 + k * 3 + Math.sin(x / 260 + ph + k * 0.04) * amp + Math.sin(x / 90 + ph) * 6; if (x < 0) g.moveTo(x, y); else g.lineTo(x, y); }
        g.stroke();
      }
    }
    ribbon(470, 70, 2, .16, 0); ribbon(520, 90, 1.5, .12, 1.7); ribbon(400, 50, 1, .1, 3.1);
    // bright core streak
    var st = g.createLinearGradient(0, 0, 1280, 0); st.addColorStop(0, 'rgba(255,255,255,0)'); st.addColorStop(0.55, 'rgba(210,245,255,.55)'); st.addColorStop(1, 'rgba(255,255,255,0)');
    g.strokeStyle = st; g.lineWidth = 3; g.beginPath();
    for (var x = -20; x <= 1300; x += 20) { var y = 500 + Math.sin(x / 260 + 0.8) * 80; if (x < 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
    // bokeh
    for (var b = 0; b < 46; b++) {
      var bx = Math.random() * 1280, by = 80 + Math.random() * 600, br = 6 + Math.random() * 34, ba = 0.04 + Math.random() * 0.12;
      var r = g.createRadialGradient(bx, by, 0, bx, by, br); r.addColorStop(0, 'rgba(180,235,255,' + ba + ')'); r.addColorStop(0.8, 'rgba(140,210,255,' + ba * 0.7 + ')'); r.addColorStop(1, 'rgba(140,210,255,0)');
      g.fillStyle = r; g.beginPath(); g.arc(bx, by, br, 0, 7); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    return c.toDataURL('image/jpeg', 0.88);
  }

  // Original evening wallpapers: the same rolling hill at sunset and under the stars.
  function hillScene(sky, hillTop, hillBot, glow, night) {
    var c = document.createElement('canvas'); c.width = 1280; c.height = 720;
    var g = c.getContext('2d'), k;
    var sg = g.createLinearGradient(0, 0, 0, 600); sky.forEach(function (s, i) { sg.addColorStop(i / (sky.length - 1), s); });
    g.fillStyle = sg; g.fillRect(0, 0, 1280, 720);
    if (night) {
      for (k = 0; k < 420; k++) { var a = Math.random(); g.fillStyle = 'rgba(255,255,255,' + (0.25 + a * 0.7) + ')'; g.fillRect(Math.random() * 1280, Math.random() * 520, a > 0.92 ? 2 : 1, a > 0.92 ? 2 : 1); }
      var m = g.createRadialGradient(1010, 150, 10, 1010, 150, 120); m.addColorStop(0, 'rgba(255,250,225,.55)'); m.addColorStop(1, 'rgba(255,250,225,0)');
      g.fillStyle = m; g.fillRect(860, 0, 300, 300); g.fillStyle = '#fbf6e2'; g.beginPath(); g.arc(1010, 150, 34, 0, 7); g.fill();
      g.fillStyle = 'rgba(200,195,170,.35)'; [[998, 140, 7], [1020, 162, 5], [1016, 136, 4]].forEach(function (b) { g.beginPath(); g.arc(b[0], b[1], b[2], 0, 7); g.fill(); });
    } else {
      var sun = g.createRadialGradient(640, 470, 10, 640, 470, 420); sun.addColorStop(0, glow); sun.addColorStop(1, 'rgba(255,170,80,0)');
      g.fillStyle = sun; g.fillRect(0, 0, 1280, 720); g.fillStyle = '#fff4d6'; g.beginPath(); g.arc(640, 468, 40, 0, 7); g.fill();
    }
    var far = g.createLinearGradient(0, 430, 0, 620); far.addColorStop(0, hillTop); far.addColorStop(1, hillBot);
    g.globalAlpha = 0.75; g.fillStyle = far; g.beginPath(); g.moveTo(0, 520); g.bezierCurveTo(260, 450, 520, 470, 760, 500); g.bezierCurveTo(980, 525, 1140, 480, 1280, 470); g.lineTo(1280, 720); g.lineTo(0, 720); g.fill(); g.globalAlpha = 1;
    var hill = g.createLinearGradient(0, 430, 0, 720); hill.addColorStop(0, hillTop); hill.addColorStop(1, hillBot);
    g.fillStyle = hill; g.beginPath(); g.moveTo(0, 600); g.bezierCurveTo(300, 470, 600, 440, 860, 520); g.bezierCurveTo(1040, 575, 1160, 600, 1280, 590); g.lineTo(1280, 720); g.lineTo(0, 720); g.fill();
    g.fillStyle = hillBot; g.fillRect(926, 470, 7, 50); [[930, 452, 34], [906, 466, 24], [954, 466, 24], [930, 432, 22]].forEach(function (b) { g.beginPath(); g.arc(b[0], b[1], b[2], 0, 7); g.fill(); });
    return c.toDataURL('image/jpeg', 0.86);
  }
  function sunsetWallpaper() { return hillScene(['#2b1d5c', '#8a3f7a', '#f07a4a', '#ffc46b'], '#4a3a2a', '#1d140c', 'rgba(255,200,110,.9)', false); }
  function nightWallpaper() { return hillScene(['#03061a', '#0b1640', '#1d2e6b'], '#14243a', '#060b14', '', true); }
  var WALLS = [
    { id: 'hill', name: 'Green Hill', make: function () { return mountainWallpaper(); }, color: '#4f8ff0', pos: 'center bottom' },
    { id: 'ribbons', name: 'Blue Glow', make: function () { return ribbonWallpaper(); }, color: '#0d3f86', pos: 'center' },
    { id: 'sunset', name: 'Sunset Hill', make: sunsetWallpaper, color: '#8a3f7a', pos: 'center bottom' },
    { id: 'night', name: 'Night Sky', make: nightWallpaper, color: '#0b1640', pos: 'center bottom' }
  ];
  var wallCache = {};
  function wallURL(id) { if (!wallCache[id]) { var w = WALLS.filter(function (x) { return x.id === id; })[0] || WALLS[0]; wallCache[id] = w.make(); } return wallCache[id]; }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } }

  // Original startup / shutdown chimes, synthesized live (no audio files).
  var actx = null;
  function chime(kind) {
    if (lsGet('rd_sound', 'on') === 'off') return;
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) { return; }
    var t = actx.currentTime + 0.05, out = actx.createGain(); out.gain.value = 0.16; out.connect(actx.destination);
    var notes = kind === 'off' ? [659.3, 523.3, 392, 261.6] : [261.6, 392, 523.3, 587.3, 784];
    notes.forEach(function (f, i) {
      var st = t + i * (kind === 'off' ? 0.16 : 0.13);
      [1, 2.01].forEach(function (mul, j) {
        var o = actx.createOscillator(), g = actx.createGain(); o.type = j ? 'sine' : 'triangle'; o.frequency.value = f * mul;
        g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(j ? 0.12 : 0.5, st + 0.04); g.gain.exponentialRampToValueAtTime(0.001, st + 1.8);
        o.connect(g); g.connect(out); o.start(st); o.stop(st + 1.9);
      });
    });
  }

  function mount(container, opts) {
    opts = opts || {};
    var base = opts.base || './'; if (!/\/$/.test(base)) base += '/';
    var mobile = !!opts.mobile;
    var TB = 40; // taskbar height (matches .rd-task in the CSS)
    if (!document.getElementById('rd-css')) { var st = h('style'); st.id = 'rd-css'; st.textContent = CSS; document.head.appendChild(st); }
    var root = h('div', 'rd'); root.setAttribute('tabindex', '-1'); container.appendChild(root);
    root.style.backgroundSize = 'cover';
    function applyWall() {
      var id = lsGet('rd_wall', 'hill'), mine = id === 'mine' ? lsGet('rd_wall_img', '') : '';
      if (id === 'mine' && !mine) id = 'hill';
      var w = WALLS.filter(function (x) { return x.id === id; })[0] || WALLS[0];
      root.style.backgroundColor = mine ? '#222' : w.color;
      root.style.backgroundImage = 'url(' + (mine || wallURL(w.id)) + ')';
      root.style.backgroundPosition = mine ? 'center' : w.pos;
    }
    applyWall();
    var state = { wins: [], z: 10, booted: false, off: false, menuOpen: false, timers: [] };
    var api = {};

    // ------------------------------------------------------------ desktop icons
    var icons = h('div', 'rd-icons'); root.appendChild(icons);
    APPS.forEach(function (a) {
      var ic = h('div', 'rd-ico', '<div class="g">' + a.glyph + '</div><div class="t">' + a.name + '</div>');
      ic.dataset.app = a.id; ic.title = a.name;
      var lastTap = 0;
      on(ic, 'pointerdown', function (e) {
        e.stopPropagation();
        icons.querySelectorAll('.rd-ico').forEach(function (o) { o.classList.remove('sel'); }); ic.classList.add('sel');
        var now = performance.now();
        if (mobile || now - lastTap < 450) { lastTap = 0; launch(a.id); } else lastTap = now;
      });
      icons.appendChild(ic);
    });
    // your own website shortcuts (made with "Add to desktop" in the Web Browser). Saved in this browser only, never uploaded.
    function loadSC() { try { return JSON.parse(localStorage.getItem('rd_shortcuts') || '[]').filter(function (x) { return x && /^https?:\/\//.test(x.url); }); } catch (e) { return []; } }
    function saveSC(l) { try { localStorage.setItem('rd_shortcuts', JSON.stringify(l)); } catch (e) {} }
    function renderSC() {
      icons.querySelectorAll('.rd-ico.sc').forEach(function (o) { o.remove(); });
      loadSC().forEach(function (sc) {
        var ic = h('div', 'rd-ico sc', '<div class="g">🌐</div><div class="t"></div>'); ic.querySelector('.t').textContent = sc.name; ic.title = sc.url; var lastTap = 0;
        on(ic, 'pointerdown', function (e) { e.stopPropagation(); icons.querySelectorAll('.rd-ico').forEach(function (o) { o.classList.remove('sel'); }); ic.classList.add('sel');
          var now = performance.now(); if (mobile || now - lastTap < 450) { lastTap = 0; openSite(sc); } else lastTap = now; });
        icons.appendChild(ic); });
    }
    function openSite(sc) { if (state.off) return; if (saver) stopSaver(); closeMenu(); return openWindow({ id: 'sc:' + sc.url, title: sc.name, glyph: '🌐', build: buildBrowser(false, sc), max: true }); }
    renderSC();
    on(root, 'pointerdown', function (e) { if (e.target === root || e.target === icons) { icons.querySelectorAll('.sel').forEach(function (o) { o.classList.remove('sel'); }); closeMenu(); } });

    // ------------------------------------------------------------ taskbar
    var task = h('div', 'rd-task'); root.appendChild(task);
    var startBtn = h('button', 'rd-btn rd-start', '<span class="lg">🌹</span>'); startBtn.title = 'Start';
    var tasks = h('div', 'rd-tasks'); var tray = h('div', 'rd-tray');
    task.append(startBtn, tasks, tray);
    function clock() { var d = new Date(); tray.innerHTML = '<span>' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '</span><span>' + d.toLocaleDateString([], { month: 'numeric', day: 'numeric', year: 'numeric' }) + '</span>'; }
    clock(); state.timers.push(setInterval(clock, 10000));

    // ------------------------------------------------------------ start menu
    var menu = h('div', 'rd-menu'); root.appendChild(menu);
    var left = h('div', 'left'); menu.appendChild(left);
    var items = h('div', 'items'); left.appendChild(items);
    var res = h('div', 'res'); left.appendChild(res);
    var srch = h('div', 'srch', '<input type="text" placeholder="Search programs" aria-label="Search programs" autocomplete="off" spellcheck="false">'); left.appendChild(srch);
    var sInp = srch.querySelector('input');
    var side = h('div', 'side', '<span class="av">👴🏾</span><span class="nm">Papa</span>'); menu.appendChild(side);
    function sq(label, fn, cls) { var q = h('div', cls || 'q', label); on(q, 'click', function (e) { e.stopPropagation(); closeMenu(); fn(); }); side.appendChild(q); return q; }
    function firstOf(g) { var a = APPS.filter(function (x) { return x.group === g; })[0]; return a ? function () { launch(a.id); } : function () {}; }
    // search: filters every program and desktop shortcut by name; Enter opens the first match
    function searchList(q) {
      q = q.toLowerCase();
      var out = APPS.filter(function (a) { return a.name.toLowerCase().indexOf(q) >= 0 || (a.group || '').indexOf(q) === 0; }).map(function (a) { return { glyph: a.glyph, name: a.name, go: function () { launch(a.id); } }; });
      loadSC().forEach(function (sc) { if (sc.name.toLowerCase().indexOf(q) >= 0 || sc.url.toLowerCase().indexOf(q) >= 0) out.push({ glyph: '🌐', name: sc.name, go: function () { openSite(sc); } }); });
      return out;
    }
    function runSearch() {
      var q = sInp.value.trim(); menu.classList.toggle('searching', !!q); res.innerHTML = '';
      if (!q) return [];
      var found = searchList(q);
      res.appendChild(h('div', 'hd', 'Programs'));
      if (!found.length) res.appendChild(h('div', 'none', 'No items match your search.'));
      found.forEach(function (f) { var x = h('div', 'rd-mi', '<span class="g">' + f.glyph + '</span><span></span>'); x.lastChild.textContent = f.name; on(x, 'click', function (e) { e.stopPropagation(); closeMenu(); f.go(); }); res.appendChild(x); });
      return found;
    }
    on(sInp, 'input', runSearch);
    on(sInp, 'pointerdown', function (e) { e.stopPropagation(); });
    on(sInp, 'click', function (e) { e.stopPropagation(); });
    on(sInp, 'keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') { var f = runSearch(); if (f.length) { closeMenu(); f[0].go(); } } else if (e.key === 'Escape') closeMenu(); });
    on(sInp, 'keyup', function (e) { e.stopPropagation(); });
    function mi(glyph, label, fn, sub) {
      var m = h('div', 'rd-mi', '<span class="g">' + glyph + '</span><span>' + label + '</span>' + (sub ? '<span class="arr">▶</span>' : ''));
      if (sub) {
        var s = h('div', 'rd-sub'); m.appendChild(s);
        sub.forEach(function (a) { var x = h('div', 'rd-mi', '<span class="g">' + a.glyph + '</span><span>' + a.name + '</span>'); on(x, 'click', function (e) { e.stopPropagation(); closeMenu(); launch(a.id); }); s.appendChild(x); });
        on(m, 'click', function (e) { e.stopPropagation(); items.querySelectorAll('.open').forEach(function (o) { if (o !== m) o.classList.remove('open'); }); m.classList.toggle('open'); });
      } else on(m, 'click', function (e) { e.stopPropagation(); closeMenu(); fn && fn(); });
      items.appendChild(m); return m;
    }
    var byGroup = function (g) { return APPS.filter(function (a) { return a.group === g; }); };
    mi('🎮', 'Games', null, byGroup('games'));
    mi('🖥️', 'DOS & Emulators', null, byGroup('dos'));
    mi('🌐', 'Internet', null, byGroup('net'));
    mi('🧰', 'Accessories', null, byGroup('acc'));
    mi('🌌', 'Screensavers', null, byGroup('tools').filter(function (a) { return a.id === 'ss'; }));
    mi('🎨', 'Personalize', function () { launch('personal'); });
    sq('Games', firstOf('games')); sq('Internet', firstOf('net')); sq('DOS & Emulators', firstOf('dos')); sq('Credits & Licenses', function () { launch('credits'); });
    sq('Shut down', function () { shutdown(); }, 'off');
    function openMenu() { menu.classList.add('open'); startBtn.classList.add('on'); state.menuOpen = true; }
    function closeMenu() { if (sInp.value) { sInp.value = ''; runSearch(); } if (sInp === document.activeElement) sInp.blur(); menu.classList.remove('open'); startBtn.classList.remove('on'); state.menuOpen = false; items.querySelectorAll('.open').forEach(function (o) { o.classList.remove('open'); }); }
    on(startBtn, 'click', function (e) { e.stopPropagation(); state.menuOpen ? closeMenu() : openMenu(); });

    // ------------------------------------------------------------ windows
    function focusWin(w) {
      state.wins.forEach(function (o) { o.el.classList.add('inactive'); o.tb.classList.remove('on'); });
      w.el.classList.remove('inactive'); w.el.classList.remove('min'); w.tb.classList.add('on'); w.el.style.zIndex = ++state.z;
      state.active = w;
    }
    function openWindow(o) {
      var ex = state.wins.filter(function (w) { return w.id === o.id; })[0];
      if (ex) { focusWin(ex); return ex; }
      var W = root.clientWidth, H = root.clientHeight - TB;
      var n = state.wins.length;
      var ww = Math.min(o.w || Math.round(W * 0.78), W - 8), wh = Math.min(o.h || Math.round(H * 0.86), H - 8);
      var left = Math.max(2, Math.min(W - ww - 2, Math.round((W - ww) / 2) + (n % 5) * 14 - 20));
      var top = Math.max(2, Math.min(H - wh - 2, 8 + (n % 5) * 14));
      var el = h('div', 'rd-win'); el.style.cssText = 'left:' + left + 'px;top:' + top + 'px;width:' + ww + 'px;height:' + wh + 'px';
      var tt = h('div', 'rd-tt', '<span class="g">' + (o.glyph || '🗔') + '</span><span class="n">' + o.title + '</span>');
      var bMin = h('button', 'rd-btn rd-wb', '▁'), bMax = h('button', 'rd-btn rd-wb', '🗖'), bX = h('button', 'rd-btn rd-wb x', '✕');
      bMin.title = 'Minimize'; bMax.title = 'Maximize'; bX.title = 'Close';
      tt.append(bMin, bMax, bX);
      var body = h('div', 'rd-body'); var cover = h('div', 'rd-cover'); body.appendChild(cover);
      el.append(tt, body); root.appendChild(el);
      var tb = h('button', 'rd-btn rd-tb', '<span>' + (o.glyph || '') + '</span><span style="overflow:hidden;text-overflow:ellipsis">' + o.title + '</span>');
      tasks.appendChild(tb);
      var w = { id: o.id, el: el, body: body, tb: tb, max: false, prev: null };
      state.wins.push(w);
      if (o.url) { var f = h('iframe'); f.src = o.url + (/dos\.html/.test(o.url) ? '&auto=1' : ''); f.setAttribute('allow', 'autoplay; fullscreen; gamepad; encrypted-media'); f.setAttribute('referrerpolicy', 'no-referrer');
        on(f, 'load', function () { try { f.contentDocument.querySelectorAll('.title a').forEach(function (a) { if (/Desktop/.test(a.textContent)) a.style.display = 'none'; }); } catch (e) {} });
        body.insertBefore(f, cover); w.iframe = f; }
      if (o.build) o.build(body, w);
      on(el, 'pointerdown', function () { if (state.active !== w) focusWin(w); }, true);
      on(tb, 'click', function () { if (el.classList.contains('min')) focusWin(w); else if (state.active === w) { el.classList.add('min'); tb.classList.remove('on'); state.active = null; } else focusWin(w); });
      on(bMin, 'click', function (e) { e.stopPropagation(); el.classList.add('min'); tb.classList.remove('on'); if (state.active === w) state.active = null; });
      function toggleMax() { if (!w.max) { w.prev = el.style.cssText; el.style.left = '0px'; el.style.top = '0px'; el.style.width = root.clientWidth + 'px'; el.style.height = (root.clientHeight - TB) + 'px'; w.max = true; bMax.textContent = '🗗'; } else { el.style.cssText = w.prev; w.max = false; bMax.textContent = '🗖'; } }
      on(bMax, 'click', function (e) { e.stopPropagation(); toggleMax(); });
      on(tt, 'dblclick', toggleMax);
      on(bX, 'click', function (e) { e.stopPropagation(); closeWin(w); });
      if ((mobile && (W < 700 || H < 460)) || o.max) toggleMax();   // phones: open maximized so games have room
      // dragging (pointer events, mapped into the desktop's own coordinate space even when it is projected in 3D)
      var dg = null;
      on(tt, 'pointerdown', function (e) {
        if (e.target.closest('.rd-wb') || w.max) return;
        var r = root.getBoundingClientRect(), s = root.offsetWidth / r.width || 1;
        dg = { x: e.clientX, y: e.clientY, l: el.offsetLeft, t: el.offsetTop, s: s };
        el.classList.add('moving'); try { tt.setPointerCapture(e.pointerId); } catch (er) {}
      });
      on(tt, 'pointermove', function (e) { if (!dg) return; var nl = dg.l + (e.clientX - dg.x) * dg.s, nt = dg.t + (e.clientY - dg.y) * dg.s;
        nl = Math.max(-el.offsetWidth + 40, Math.min(root.clientWidth - 40, nl)); nt = Math.max(0, Math.min(root.clientHeight - TB - 20, nt));
        el.style.left = nl + 'px'; el.style.top = nt + 'px'; });
      var end = function () { dg = null; el.classList.remove('moving'); };
      on(tt, 'pointerup', end); on(tt, 'pointercancel', end);
      focusWin(w);
      return w;
    }
    function closeWin(w) {
      if (w.onClose) try { w.onClose(); } catch (e) {}
      w.el.remove(); w.tb.remove(); state.wins = state.wins.filter(function (o) { return o !== w; }); setTimeout(idleReset, 0);
      var top = state.wins.filter(function (o) { return !o.el.classList.contains('min'); }).sort(function (a, b) { return (+b.el.style.zIndex) - (+a.el.style.zIndex); })[0];
      if (top) focusWin(top); else state.active = null;
    }

    // ------------------------------------------------------------ built-in apps
    var JSDOS = 'https://v8.js-dos.com/latest/'; var jsdosP = null;
    function loadJsDos() {
      if (window.Dos) return Promise.resolve(window.Dos);
      if (jsdosP) return jsdosP;
      jsdosP = new Promise(function (res, rej) { var l = h('link'); l.rel = 'stylesheet'; l.href = JSDOS + 'js-dos.css'; document.head.appendChild(l);
        var s = h('script'); s.src = JSDOS + 'js-dos.js'; s.onload = function () { res(window.Dos); }; s.onerror = function () { jsdosP = null; rej(new Error('js-dos could not load (offline?)')); }; document.head.appendChild(s); });
      return jsdosP;
    }
    function runDos(w, url, name, blob) {
      w.body.querySelectorAll('iframe,.rd-dos').forEach(function (n) { n.remove(); });
      var box = h('div', 'rd-dos', '<p style="color:#ccc;padding:20px;font-family:monospace">Loading DOS…</p>');
      box.style.cssText = 'position:absolute;inset:0;background:#000'; w.body.insertBefore(box, w.body.firstChild);
      loadJsDos().then(function (Dos) { box.innerHTML = ''; w.dos = Dos(box, { url: url, autoStart: true, kiosk: true, noCloud: true, mouseCapture: false, theme: 'dark' }); w.blob = blob ? url : null; })
        .catch(function (e) { box.innerHTML = '<p style="color:#f88;padding:20px;font-family:monospace">' + e.message + '</p>'; });
    }
    function stopDosIn(w) { if (w.dos) { try { w.dos.stop && w.dos.stop(); } catch (e) {} if (w.blob) URL.revokeObjectURL(w.blob); w.dos = null; } }
    function buildDosGames(body, w) {
      var d = h('div', 'rd-dlg', '<div>Free to share: freeware and shareware episodes the authors allowed anyone to copy. They load from the js-dos service when you start them.</div><div class="rd-list" data-list><div>Loading list…</div></div>');
      body.insertBefore(d, body.firstChild);
      var list = d.querySelector('[data-list]');
      fetch(opts.dosGamesUrl || (base + '../js/retro-pc-games.json')).then(function (r) { return r.json(); }).then(function (j) {
        var games = j.games || []; list.innerHTML = '';
        if (!games.length) list.innerHTML = '<div>No game list found.</div>';
        games.forEach(function (g) { var r = h('div', '', '<b>' + g.name + '</b><br><span style="font-size:10px">' + (g.why || '') + '</span>'); r.dataset.g = g.name; on(r, 'click', function () { runDos(w, g.url, g.name); }); list.appendChild(r); });
      }).catch(function () { list.innerHTML = '<div>No game list found.</div>'; });
      w.onClose = function () { stopDosIn(w); };
    }
    function buildMine(body, w) {
      var d = h('div', 'rd-dlg', '<div>Run your own DOS programs from this device. Nothing is uploaded — the file is opened only in this browser.</div>' +
        '<div>Use a <b>.jsdos</b> bundle or a <b>.zip</b> of a DOS program.</div><div class="row"><button class="rd-btn" data-pick style="padding:6px 12px">💾 Open a program…</button></div>');
      body.insertBefore(d, body.firstChild);
      on(d.querySelector('[data-pick]'), 'click', function () { var i = h('input'); i.type = 'file'; i.accept = '.jsdos,.zip'; i.style.display = 'none'; document.body.appendChild(i);
        on(i, 'change', function () { var f = i.files[0]; i.remove(); if (f) runDos(w, URL.createObjectURL(f), f.name, true); }); i.click(); });
      w.onClose = function () { stopDosIn(w); };
    }
    function buildBrowser(way, start) {
      return function (body) {
        var years = [1996, 1997, 1998, 1999, 2000, 2001, 2003, 2005, 2008];
        var d = h('div', 'rd-dlg'); d.style.gap = '6px';
        d.innerHTML = '<div class="row">' + (way ? '<select class="rd-in" data-year style="flex:0 0 auto">' + years.map(function (y) { return '<option' + (y === 1998 ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>' : '') +
          '<input class="rd-in" data-url value="' + (way ? 'yahoo.com' : '') + '" placeholder="' + (way ? 'a web address, e.g. espn.com' : 'type an address or paste a YouTube link') + '"><button class="rd-btn" data-go>Go</button><button class="rd-btn" data-tab title="Open in a new tab">↗</button>' + (way ? '' : '<button class="rd-btn" data-sc title="Make a desktop icon for this site">' + (start ? '✕ Remove icon' : '⭐ Add to desktop') + '</button>') + '</div>' +
          '<div class="rd-inset"><iframe data-frame referrerpolicy="no-referrer" allow="autoplay; encrypted-media; fullscreen"></iframe></div>' +
          '<div style="font-size:10px">If a page stays blank, that site doesn\'t allow being shown inside another page — press ↗ to open it in a new tab.</div>';
        body.insertBefore(d, body.firstChild);
        var inp = d.querySelector('[data-url]'), fr = d.querySelector('[data-frame]'), yr = d.querySelector('[data-year]');
        function go() { var u = inp.value.trim(); if (!u) return; var yt = u.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
          if (way) u = 'https://web.archive.org/web/' + yr.value + '0101000000/' + u.replace(/^https?:\/\//, '');
          else if (yt) u = 'https://www.youtube-nocookie.com/embed/' + yt[1] + '?autoplay=1&playsinline=1';
          else if (!/^https?:\/\//.test(u)) u = /\s/.test(u) || !/\./.test(u) ? 'https://duckduckgo.com/?q=' + encodeURIComponent(u) : 'https://' + u;
          fr.src = u; fr.dataset.u = u; }
        on(inp, 'keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') go(); }); on(inp, 'keyup', function (e) { e.stopPropagation(); });
        on(d.querySelector('[data-go]'), 'click', go);
        on(d.querySelector('[data-tab]'), 'click', function () { var u = fr.dataset.u || inp.value; if (u) window.open(u, '_blank', 'noopener'); });
        var scB = d.querySelector('[data-sc]');
        if (scB) on(scB, 'click', function () {
          var l = loadSC();
          if (start) { if (!confirm('Remove the "' + start.name + '" icon from the desktop?')) return; saveSC(l.filter(function (x) { return x.url !== start.url; })); renderSC(); scB.disabled = true; scB.textContent = 'Removed'; return; }
          var u = fr.dataset.u || ''; if (!u) { go(); u = fr.dataset.u || ''; } if (!/^https?:\/\//.test(u)) return;
          var host = ''; try { host = new URL(u).hostname.replace(/^www\./, ''); } catch (e) {}
          var name = prompt('Name for the desktop icon:', host.split('.')[0] || host); if (name === null) return; name = name.trim().slice(0, 24) || host;
          if (!l.some(function (x) { return x.url === u; })) l.push({ name: name, url: u }); saveSC(l); renderSC(); scB.textContent = '✓ On the desktop'; });
        if (start) { inp.value = start.url; go(); }
        if (way) go();
      };
    }
    var ssMode = 'stars';
    function buildSS(body) {
      var d = h('div', 'rd-dlg', '<div><b>Screen Saver</b></div><div class="row" data-pick></div><div class="row"><button class="rd-btn" data-prev>Preview</button></div><div class="rd-inset" data-prevbox style="background:#000"><iframe data-ssf></iframe></div><div style="font-size:10px">Preview plays inside this window. "Full screen" covers the whole retro desktop.</div><div class="row"><button class="rd-btn" data-full>Full screen</button></div>');
      body.insertBefore(d, body.firstChild);
      var pick = d.querySelector('[data-pick]'), f = d.querySelector('[data-ssf]');
      [['stars', '1 · Starfield'], ['mystify', '2 · Mystify Lines'], ['pipes', '3 · 3D Pipes']].forEach(function (o) {
        var b = h('button', 'rd-btn', o[1]); b.dataset.m = o[0]; on(b, 'click', function () { ssMode = o[0]; paint(); preview(); }); pick.appendChild(b); });
      function paint() { pick.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.m === ssMode); }); }
      function preview() { f.src = base + 'screensaver.html?noidle&m=' + ssMode; }
      on(d.querySelector('[data-prev]'), 'click', preview);
      on(d.querySelector('[data-full]'), 'click', function () { startSaver(ssMode); });
      paint(); preview();
    }

    // full-desktop screensaver overlay (inside this desktop only)
    var saver = null;
    function startSaver(mode) {
      stopSaver();
      saver = h('iframe'); saver.src = base + 'screensaver.html?noidle&m=' + (mode || ssMode); saver.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;z-index:9600;background:#000';
      root.appendChild(saver);
      setTimeout(function () { ['pointerdown', 'keydown'].forEach(function (n) { root.addEventListener(n, saverExit, true); }); }, 700);
    }
    function saverExit(e) { if (saver && e.target !== saver) { /* clicks land on the iframe; parent events also count */ } stopSaver(); }
    function stopSaver() { if (saver) { saver.remove(); saver = null; } ['pointerdown', 'keydown'].forEach(function (n) { root.removeEventListener(n, saverExit, true); }); idleReset(); }
    on(window, 'message', function (e) { if (e.data && e.data.rpScreensaverExit) stopSaver(); });
    // idle: start chosen screensaver after 2 minutes without input (standalone page behaviour kept)
    var idleT = 0;
    function idleReset() { clearTimeout(idleT); if (saver || !state.booted || state.off || state.wins.length) return;   // no idle saver while a game window is open
      var m = null; try { m = localStorage.getItem('rp_ss'); } catch (e) {}
      if (m === 'off') return; idleT = setTimeout(function () { if (!document.hidden) startSaver(m || 'stars'); }, (opts.idleMs || 120000)); }
    ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel'].forEach(function (n) { root.addEventListener(n, function () { if (!saver) idleReset(); }, { passive: true }); });

    function launch(id) {
      if (state.off) return;
      if (saver) stopSaver();
      var a = APPS.filter(function (x) { return x.id === id; })[0]; if (!a) return null;
      closeMenu();
      if (a.url) return openWindow({ id: a.id, title: a.name, glyph: a.glyph, url: base + a.url });
      if (a.app === 'dosgames') return openWindow({ id: a.id, title: a.name, glyph: a.glyph, build: buildDosGames, w: 460, h: 320 });
      if (a.app === 'mine') return openWindow({ id: a.id, title: a.name, glyph: a.glyph, build: buildMine, w: 420, h: 280 });
      if (a.app === 'browser') return openWindow({ id: a.id, title: 'Web Browser', glyph: a.glyph, build: buildBrowser(false) });
      if (a.app === 'wayback') return openWindow({ id: a.id, title: 'Wayback Machine — the old web', glyph: a.glyph, build: buildBrowser(true) });
      if (a.app === 'ss') return openWindow({ id: a.id, title: 'Screensavers', glyph: a.glyph, build: buildSS, w: 440, h: 360 });
      if (a.app === 'notes') return openWindow({ id: a.id, title: 'Notes', glyph: a.glyph, build: buildNotes, w: 460, h: 340 });
      if (a.app === 'paint') return openWindow({ id: a.id, title: 'Paint', glyph: a.glyph, build: buildPaint, w: 560, h: 420 });
      if (a.app === 'calc') return openWindow({ id: a.id, title: 'Calculator', glyph: a.glyph, build: buildCalc, w: 250, h: 330 });
      if (a.app === 'personal') return openWindow({ id: a.id, title: 'Personalize', glyph: a.glyph, build: buildPersonal, w: 470, h: 380 });
      return null;
    }

    // ------------------------------------------------------------ Accessories: Notes, Paint, Calculator (saved in this browser only)
    function download(name, href) { var a = h('a'); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
    function stopKeys(n) { ['keydown', 'keyup', 'keypress'].forEach(function (t) { on(n, t, function (e) { e.stopPropagation(); }); }); }
    function buildNotes(body) {
      var d = h('div', 'rd-notes', '<div class="bar"><button class="rd-btn" data-new>New</button><button class="rd-btn" data-save>💾 Save .txt</button><button class="rd-btn" data-sm>A−</button><button class="rd-btn" data-lg>A+</button><span class="st"></span></div><textarea spellcheck="false" placeholder="Type here… notes save on this device automatically."></textarea>');
      body.appendChild(d);
      var ta = d.querySelector('textarea'), st = d.querySelector('.st'), fs = +lsGet('rd_notes_fs', '15') || 15, t = 0;
      ta.value = lsGet('rd_notes', ''); ta.style.fontSize = fs + 'px'; stopKeys(ta);
      function count() { var w = ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0; st.textContent = w + ' word' + (w === 1 ? '' : 's'); }
      on(ta, 'input', function () { count(); clearTimeout(t); t = setTimeout(function () { if (!lsSet('rd_notes', ta.value)) st.textContent = 'Not saved: this device is out of space'; else count(); }, 300); });
      on(d.querySelector('[data-new]'), 'click', function () { if (!ta.value || confirm('Clear these notes?')) { ta.value = ''; lsSet('rd_notes', ''); count(); ta.focus(); } });
      on(d.querySelector('[data-save]'), 'click', function () { download('notes.txt', 'data:text/plain;charset=utf-8,' + encodeURIComponent(ta.value)); });
      function size(n) { fs = Math.max(10, Math.min(32, fs + n)); ta.style.fontSize = fs + 'px'; lsSet('rd_notes_fs', String(fs)); }
      on(d.querySelector('[data-sm]'), 'click', function () { size(-2); }); on(d.querySelector('[data-lg]'), 'click', function () { size(2); });
      count();
    }
    function buildPaint(body) {
      var COLORS = ['#000000', '#7f7f7f', '#ffffff', '#c3c3c3', '#e02020', '#ff8c1a', '#ffd21a', '#2fb82f', '#1fb8d6', '#2a5bd7', '#8a3fd1', '#f07ab8', '#7a4a1e', '#5c3a8c'];
      var d = h('div', 'rd-paint', '<div class="bar"><span class="pal"></span><select data-size><option value="2">Thin</option><option value="5" selected>Medium</option><option value="12">Thick</option><option value="28">Huge</option></select><button class="rd-btn" data-er>🧽 Eraser</button><button class="rd-btn" data-undo>↶</button><button class="rd-btn" data-clr>Clear</button><button class="rd-btn" data-png>💾 Save</button><button class="rd-btn" data-bg>🖼️ Set as background</button></div><div class="cv"><canvas></canvas></div>');
      body.appendChild(d);
      var cv = d.querySelector('canvas'), g = cv.getContext('2d'), wrap = d.querySelector('.cv'), color = '#000000', er = false, undo = [];
      cv.width = 1000; cv.height = 640; g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      var saved = lsGet('rd_paint', ''); if (saved) { var im = new Image(); im.onload = function () { g.drawImage(im, 0, 0); }; im.src = saved; }
      var pal = d.querySelector('.pal');
      COLORS.forEach(function (c, i) { var b = h('button', 'sw' + (i === 0 ? ' on' : '')); b.style.background = c; b.title = c; on(b, 'click', function () { color = c; er = false; eb.classList.remove('on'); pal.querySelectorAll('.sw').forEach(function (x) { x.classList.toggle('on', x === b); }); }); pal.appendChild(b); });
      var eb = d.querySelector('[data-er]'), sz = d.querySelector('[data-size]');
      on(eb, 'click', function () { er = !er; eb.classList.toggle('on', er); });
      function persist() { clearTimeout(persist.t); persist.t = setTimeout(function () { lsSet('rd_paint', cv.toDataURL('image/jpeg', 0.8)); }, 400); }
      function pos(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height]; }
      var drawing = null;
      on(cv, 'pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); try { cv.setPointerCapture(e.pointerId); } catch (x) {}
        undo.push(g.getImageData(0, 0, cv.width, cv.height)); if (undo.length > 15) undo.shift();
        drawing = pos(e); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = er ? '#ffffff' : color; g.lineWidth = +sz.value * (er ? 2.5 : 1) * (cv.width / Math.max(1, cv.getBoundingClientRect().width)) ;
        g.beginPath(); g.arc(drawing[0], drawing[1], g.lineWidth / 2, 0, 7); g.fill(); });
      on(cv, 'pointermove', function (e) { if (!drawing) return; var p = pos(e); g.beginPath(); g.moveTo(drawing[0], drawing[1]); g.lineTo(p[0], p[1]); g.stroke(); drawing = p; });
      ['pointerup', 'pointercancel'].forEach(function (n) { on(cv, n, function () { if (drawing) { drawing = null; persist(); } }); });
      on(d.querySelector('[data-undo]'), 'click', function () { var u = undo.pop(); if (u) { g.putImageData(u, 0, 0); persist(); } });
      on(d.querySelector('[data-clr]'), 'click', function () { undo.push(g.getImageData(0, 0, cv.width, cv.height)); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); persist(); });
      on(d.querySelector('[data-png]'), 'click', function () { download('papa-paint.png', cv.toDataURL('image/png')); });
      on(d.querySelector('[data-bg]'), 'click', function () { var data = cv.toDataURL('image/jpeg', 0.8); if (!lsSet('rd_wall_img', data)) { alert('Not enough space on this device to save it as the background.'); return; } lsSet('rd_wall', 'mine'); applyWall(); });
    }
    function buildCalc(body) {
      var d = h('div', 'rd-calc', '<div class="scr"><div class="ex"></div><div class="v">0</div></div><div class="keys"></div>'); body.appendChild(d);
      var vEl = d.querySelector('.v'), exEl = d.querySelector('.ex'), cur = '0', acc = null, op = null, fresh = true;
      var K = [['C', 'fn'], ['±', 'fn'], ['%', 'fn'], ['÷', 'op'], ['7'], ['8'], ['9'], ['×', 'op'], ['4'], ['5'], ['6'], ['−', 'op'], ['1'], ['2'], ['3'], ['+', 'op'], ['0', 'z'], ['.'], ['=', 'eq']];
      function fmt(n) { if (!isFinite(n)) return 'Error'; var t = String(+n.toPrecision(12)); return t.length > 14 ? n.toExponential(6) : t; }
      function calc(a, b, o) { return o === '+' ? a + b : o === '−' ? a - b : o === '×' ? a * b : o === '÷' ? a / b : b; }
      function show() { vEl.textContent = cur; exEl.textContent = op ? fmt(acc) + ' ' + op : ''; }
      function press(k) {
        if (/^[0-9]$/.test(k)) { cur = fresh || cur === '0' ? k : (cur.length < 14 ? cur + k : cur); fresh = false; }
        else if (k === '.') { if (fresh) { cur = '0.'; fresh = false; } else if (cur.indexOf('.') < 0) cur += '.'; }
        else if (k === 'C') { cur = '0'; acc = null; op = null; fresh = true; }
        else if (k === '±') { cur = cur.charAt(0) === '-' ? cur.slice(1) : (cur === '0' ? cur : '-' + cur); }
        else if (k === '%') { cur = fmt(parseFloat(cur) / 100); fresh = true; }
        else if (k === '=') { if (op) { cur = fmt(calc(acc, parseFloat(cur), op)); acc = null; op = null; fresh = true; } }
        else { if (op && !fresh) cur = fmt(calc(acc, parseFloat(cur), op)); acc = parseFloat(cur); op = k; fresh = true; }
        show();
      }
      var keys = d.querySelector('.keys');
      K.forEach(function (k) { var b = h('button', 'rd-btn ' + (k[1] || ''), k[0]); on(b, 'click', function () { press(k[0]); }); keys.appendChild(b); });
      var MAP = { '/': '÷', '*': '×', '-': '−', '+': '+', Enter: '=', '=': '=', Escape: 'C', Backspace: 'BS', '%': '%', '.': '.' };
      d.tabIndex = 0; stopKeys(d);
      on(d, 'keydown', function (e) { var k = /^[0-9]$/.test(e.key) ? e.key : MAP[e.key]; if (!k) return; e.preventDefault(); if (k === 'BS') { cur = cur.length > 1 && !fresh ? cur.slice(0, -1) : '0'; show(); } else press(k); });
      on(d, 'pointerdown', function () { d.focus(); });
    }

    // ------------------------------------------------------------ Personalize (wallpaper, sound, clock). Saved in this browser only.
    function buildPersonal(body) {
      var d = h('div', 'rd-pers'); body.appendChild(d);
      function draw() {
        var cur = lsGet('rd_wall', 'hill'), mine = lsGet('rd_wall_img', '');
        d.innerHTML = '<div class="hd">Desktop background</div><div class="th"></div>'
          + '<div class="row"><button class="rd-btn" data-own>🖼️ Use my own picture…</button>' + (mine ? '<button class="rd-btn" data-forget>Remove my picture</button>' : '') + '</div>'
          + '<div class="note">Your picture stays on this device. It is never uploaded.</div>'
          + '<div class="hd">Sounds and gadgets</div>'
          + '<label><input type="checkbox" data-snd> Play the startup sound</label>'
          + '<label><input type="checkbox" data-clk> Show the desktop clock</label>';
        var th = d.querySelector('.th');
        WALLS.concat(mine ? [{ id: 'mine', name: 'My picture' }] : []).forEach(function (w) {
          var b = h('button', 'rd-btn wp' + (cur === w.id ? ' on' : ''), '<i></i><span></span>');
          b.querySelector('i').style.backgroundImage = 'url(' + (w.id === 'mine' ? mine : wallURL(w.id)) + ')'; b.querySelector('span').textContent = w.name;
          on(b, 'click', function () { lsSet('rd_wall', w.id); applyWall(); draw(); }); th.appendChild(b);
        });
        var snd = d.querySelector('[data-snd]'), clk = d.querySelector('[data-clk]');
        snd.checked = lsGet('rd_sound', 'on') !== 'off'; clk.checked = lsGet('rd_clock', 'on') !== 'off';
        on(snd, 'change', function () { lsSet('rd_sound', snd.checked ? 'on' : 'off'); if (snd.checked) chime('on'); });
        on(clk, 'change', function () { lsSet('rd_clock', clk.checked ? 'on' : 'off'); showGadget(); });
        on(d.querySelector('[data-own]'), 'click', function () { pickOwn(draw); });
        var fg = d.querySelector('[data-forget]'); if (fg) on(fg, 'click', function () { lsSet('rd_wall_img', null); if (lsGet('rd_wall', '') === 'mine') lsSet('rd_wall', 'hill'); applyWall(); draw(); });
      }
      draw();
    }
    // own picture: shrunk to fit the screen and kept as a small JPEG in this browser's storage
    function pickOwn(done) {
      var i = h('input'); i.type = 'file'; i.accept = 'image/*'; i.style.display = 'none'; document.body.appendChild(i);
      on(i, 'change', function () {
        var f = i.files && i.files[0]; i.remove(); if (!f) return;
        var url = URL.createObjectURL(f), img = new Image();
        img.onload = function () {
          var sc = Math.min(1, 1280 / img.width, 1280 / img.height), c = document.createElement('canvas');
          c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
          var data = c.toDataURL('image/jpeg', 0.8);
          if (!lsSet('rd_wall_img', data)) { data = c.toDataURL('image/jpeg', 0.55); if (!lsSet('rd_wall_img', data)) { alert('That picture is too big to save on this device. Try a smaller one.'); return; } }
          lsSet('rd_wall', 'mine'); applyWall(); done && done();
        };
        img.onerror = function () { URL.revokeObjectURL(url); alert('That file could not be opened as a picture.'); };
        img.src = url;
      });
      i.click();
    }
    // analog clock gadget (top-right of the desktop)
    var gadget = h('div', 'rd-gadget', '<canvas width="220" height="220"></canvas>'); root.appendChild(gadget);
    var gc = gadget.querySelector('canvas').getContext('2d');
    function drawGadget() {
      if (gadget.style.display === 'none') return;
      var d = new Date(), g = gc, R = 110; g.clearRect(0, 0, 220, 220); g.save(); g.translate(R, R);
      var face = g.createRadialGradient(-20, -30, 10, 0, 0, R); face.addColorStop(0, '#ffffff'); face.addColorStop(1, '#cfdceb');
      g.fillStyle = face; g.beginPath(); g.arc(0, 0, R - 8, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = '#2b3d55'; g.stroke();
      for (var k = 0; k < 60; k++) { var a = k * Math.PI / 30, big = k % 5 === 0; g.strokeStyle = big ? '#2b3d55' : '#8aa0b8'; g.lineWidth = big ? 4 : 1.5; g.beginPath(); g.moveTo(Math.sin(a) * (R - 16), -Math.cos(a) * (R - 16)); g.lineTo(Math.sin(a) * (R - (big ? 30 : 22)), -Math.cos(a) * (R - (big ? 30 : 22))); g.stroke(); }
      function hand(ang, len, wid, col) { g.strokeStyle = col; g.lineWidth = wid; g.lineCap = 'round'; g.beginPath(); g.moveTo(-Math.sin(ang) * 12, Math.cos(ang) * 12); g.lineTo(Math.sin(ang) * len, -Math.cos(ang) * len); g.stroke(); }
      var s = d.getSeconds(), m = d.getMinutes() + s / 60, hr = (d.getHours() % 12) + m / 60;
      hand(hr * Math.PI / 6, 50, 8, '#1d2b3e'); hand(m * Math.PI / 30, 74, 5, '#1d2b3e'); hand(s * Math.PI / 30, 80, 2, '#c8102e');
      g.fillStyle = '#c8102e'; g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill();
      var gl = g.createLinearGradient(0, -R, 0, 0); gl.addColorStop(0, 'rgba(255,255,255,.55)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gl; g.beginPath(); g.ellipse(0, -R * 0.45, R * 0.75, R * 0.45, 0, 0, 7); g.fill(); g.restore();
    }
    function showGadget() { gadget.style.display = lsGet('rd_clock', 'on') === 'off' ? 'none' : ''; root.classList.toggle('has-gadget', gadget.style.display !== 'none'); drawGadget(); }
    showGadget(); state.timers.push(setInterval(drawGadget, 1000));

    // right-click (or press and hold on a phone) on the empty desktop
    var ctxm = h('div', 'rd-ctx'); root.appendChild(ctxm);
    function closeCtx() { ctxm.classList.remove('open'); }
    function ctxItem(label, fn) { var x = h('div', 'rd-mi', label); on(x, 'click', function (e) { e.stopPropagation(); closeCtx(); fn(); }); ctxm.appendChild(x); }
    function openCtx(cx, cy) {
      if (state.off || !state.booted) return;
      closeMenu(); ctxm.innerHTML = '';
      ctxItem('<span class="g">🎨</span><span>Personalize</span>', function () { launch('personal'); });
      ctxItem('<span class="g">🖼️</span><span>Next background</span>', function () { var ids = WALLS.map(function (w) { return w.id; }); if (lsGet('rd_wall_img', '')) ids.push('mine'); var k = ids.indexOf(lsGet('rd_wall', 'hill')); lsSet('rd_wall', ids[(k + 1) % ids.length]); applyWall(); });
      ctxItem('<span class="g">🕒</span><span>' + (lsGet('rd_clock', 'on') === 'off' ? 'Show' : 'Hide') + ' clock</span>', function () { lsSet('rd_clock', lsGet('rd_clock', 'on') === 'off' ? 'on' : 'off'); showGadget(); });
      ctxItem('<span class="g">🔄</span><span>Refresh</span>', function () { icons.style.opacity = '0'; setTimeout(function () { icons.style.opacity = ''; }, 140); });
      ctxItem('<span class="g">🌐</span><span>Web Browser</span>', function () { launch('web'); });
      var r = root.getBoundingClientRect(), s = root.offsetWidth / r.width || 1;
      var x = (cx - r.left) * s, y = (cy - r.top) * s;
      ctxm.classList.add('open');
      x = Math.max(2, Math.min(root.clientWidth - ctxm.offsetWidth - 2, x)); y = Math.max(2, Math.min(root.clientHeight - TB - ctxm.offsetHeight - 2, y));
      ctxm.style.left = x + 'px'; ctxm.style.top = y + 'px';
    }
    var emptyHit = function (t) { return t === root || t === icons || t === gadget || t.parentNode === gadget; };
    on(root, 'contextmenu', function (e) { if (!emptyHit(e.target)) return; e.preventDefault(); openCtx(e.clientX, e.clientY); });
    var hold = null;
    on(root, 'pointerdown', function (e) {
      if (!ctxm.contains(e.target)) closeCtx();
      if (e.pointerType !== 'touch' || !emptyHit(e.target)) return;
      var sx = e.clientX, sy = e.clientY; clearTimeout(hold && hold.t);
      hold = { x: sx, y: sy, t: setTimeout(function () { hold = null; openCtx(sx, sy); }, 550) };
    });
    on(root, 'pointermove', function (e) { if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 10) { clearTimeout(hold.t); hold = null; } });
    ['pointerup', 'pointercancel'].forEach(function (n) { on(root, n, function () { if (hold) { clearTimeout(hold.t); hold = null; } }); });

    // ------------------------------------------------------------ boot sequence
    var boot = h('div', 'rd-boot'); root.appendChild(boot);
    var splash = h('div', 'rd-splash', '<div class="box"><div class="spin"></div><div style="font:300 34px Segoe UI,Tahoma,sans-serif">Welcome</div><div style="font-size:12px">Loading Papa\'s settings…</div><div class="bar"><i></i></div></div>');
    root.appendChild(splash);
    var off = h('div', 'rd-off', '<div>It\'s now safe to turn off<br>your computer.<br><br><span style="color:#aaa;font-size:12px">(tap or click to start again)</span></div>'); root.appendChild(off);
    on(off, 'click', function () { off.classList.remove('on'); state.off = false; api.boot(); });
    var bootRun = 0;
    function bootSeq() {
      var my = ++bootRun; boot.style.display = 'flex'; splash.classList.remove('on'); state.booted = false;
      boot.innerHTML = '<div class="orb">🌹</div><div class="logo">Starting Rose Street</div><div class="skip">press a key or tap to skip</div>';
      state.timers.push(setTimeout(function () { if (my === bootRun) showSplash(); }, 2600));
    }
    function showSplash() {
      bootRun++; boot.style.display = 'none'; splash.classList.add('on');
      var bar = splash.querySelector('.bar i'); bar.style.width = '0';
      var t0 = performance.now();
      (function step() { var p = Math.min(1, (performance.now() - t0) / 1400); bar.style.width = (p * 100) + '%'; if (p < 1 && splash.classList.contains('on')) requestAnimationFrame(step); else finishBoot(); })();
    }
    function finishBoot() { bootRun++; boot.style.display = 'none'; splash.classList.remove('on'); state.booted = true; idleReset(); chime('on'); if (opts.onDesktop) opts.onDesktop(); }
    on(boot, 'pointerdown', function (e) { e.stopPropagation(); if (boot.style.display !== 'none') showSplash(); });
    on(splash, 'pointerdown', function (e) { e.stopPropagation(); finishBoot(); });
    function shutdown() {
      closeMenu(); closeCtx(); state.wins.slice().forEach(closeWin); stopSaver(); state.off = true; state.booted = false;
      chime('off'); off.classList.add('on');
    }

    // ------------------------------------------------------------ sizing class
    function resize() {
      root.classList.toggle('compact', root.clientWidth < 520);
      state.wins.forEach(function (w) {
        if (w.max) { w.el.style.width = root.clientWidth + 'px'; w.el.style.height = Math.max(60, root.clientHeight - TB) + 'px'; return; }
        var l = parseFloat(w.el.style.left) || 0, t = parseFloat(w.el.style.top) || 0;
        w.el.style.left = Math.max(0, Math.min(l, Math.max(0, root.clientWidth - 48))) + 'px';
        w.el.style.top = Math.max(0, Math.min(t, Math.max(0, root.clientHeight - 56))) + 'px';
        if (w.el.offsetWidth > root.clientWidth - 4) w.el.style.width = Math.max(120, root.clientWidth - 8) + 'px';
        if (w.el.offsetHeight > root.clientHeight - TB - 4) w.el.style.height = Math.max(80, root.clientHeight - TB - 6) + 'px';
      });
    }
    if (window.ResizeObserver) new ResizeObserver(resize).observe(root); on(window, 'resize', resize); resize();

    api = {
      root: root, launch: launch, boot: bootSeq, skipBoot: finishBoot, shutdown: shutdown, startSaver: startSaver, stopSaver: stopSaver,
      windows: function () { return state.wins.map(function (w) { return w.id; }); },
      get booted() { return state.booted; },
      destroy: function () { bootRun++; state.timers.forEach(function (t) { clearTimeout(t); clearInterval(t); }); state.wins.slice().forEach(closeWin); root.remove(); }
    };
    root.__rd = api;
    if (opts.boot === false) finishBoot(); else bootSeq();
    return api;
  }
  window.RetroDesktop = { mount: mount, apps: APPS };
})();
