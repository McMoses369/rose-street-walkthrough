/* Builds the FreeDOS PC (v86) games hard disk C: in the browser from files already in this repo:
   retro-pc/dos/keen.js and retro-pc/dos/wolf.js (js-dos zip bundles, base64) plus the two vendor texts in retro-pc/dos/.
   Layout matches the disk image built with mtools: 8 MB disk, one FAT12 partition at LBA 63 (16 sectors/track, 16 heads),
   512-byte sectors, 2 KB clusters, 2 FATs of 12 sectors, 512 root entries. No Microsoft files. MIT. */
(function () {
  var DISK_SIZE = 8388608, PART = 63, RSV = 1, NFAT = 2, SPF = 12, ROOT_ENT = 512, SPC = 4, BPS = 512;
  var FAT_START = PART + RSV, ROOT_START = FAT_START + NFAT * SPF, DATA_START = ROOT_START + (ROOT_ENT * 32) / BPS;
  var CLUSTER = SPC * BPS;
  // Volume boot record (BPB + mtools "non-system disk" stub), copied from the mtools-built image.
  
  function b64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function loadScript(src) {
    return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function () { rej(new Error('could not load ' + src)); }; document.head.appendChild(s); });
  }
  async function inflateRaw(u8) {
    var st = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(st).arrayBuffer());
  }
  // minimal ZIP reader (stored + deflate)
  async function unzip(u8) {
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), eocd = -1;
    for (var i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('zip: no end record');
    var n = dv.getUint16(eocd + 10, true), off = dv.getUint32(eocd + 16, true), out = [];
    for (var k = 0; k < n; k++) {
      if (dv.getUint32(off, true) !== 0x02014b50) throw new Error('zip: bad central dir');
      var method = dv.getUint16(off + 10, true), csize = dv.getUint32(off + 20, true);
      var nl = dv.getUint16(off + 28, true), el = dv.getUint16(off + 30, true), cl = dv.getUint16(off + 32, true), lho = dv.getUint32(off + 42, true);
      var name = new TextDecoder().decode(u8.subarray(off + 46, off + 46 + nl));
      var lnl = dv.getUint16(lho + 26, true), lel = dv.getUint16(lho + 28, true), ds = lho + 30 + lnl + lel;
      var data = u8.subarray(ds, ds + csize);
      if (!name.endsWith('/')) out.push({ path: name, data: method === 0 ? data : await inflateRaw(data) });
      off += 46 + nl + el + cl;
    }
    return out;
  }
  // ---- FAT12 writer
  function Fat(img) { this.img = img; this.next = 2; this.fat = []; }
  Fat.prototype.set = function (n, v) { this.fat[n] = v; };
  Fat.prototype.alloc = function (count) { var list = []; for (var i = 0; i < count; i++) list.push(this.next++); for (var j = 0; j < list.length; j++) this.set(list[j], j + 1 < list.length ? list[j + 1] : 0xfff); return list; };
  Fat.prototype.write = function () {
    var bytes = new Uint8Array(SPF * BPS);
    this.fat[0] = 0xff8; this.fat[1] = 0xfff;
    for (var n = 0; n < this.next; n++) {
      var v = this.fat[n] || 0, o = n + (n >> 1);
      if ((n & 1) === 0) { bytes[o] = v & 0xff; bytes[o + 1] = (bytes[o + 1] & 0xf0) | ((v >> 8) & 0x0f); }
      else { bytes[o] = (bytes[o] & 0x0f) | ((v << 4) & 0xf0); bytes[o + 1] = (v >> 4) & 0xff; }
    }
    for (var k = 0; k < NFAT; k++) this.img.set(bytes, (FAT_START + k * SPF) * BPS);
  };
  function shortName(name) {
    var up = name.toUpperCase(), dot = up.lastIndexOf('.'), base = dot > 0 ? up.slice(0, dot) : up, ext = dot > 0 ? up.slice(dot + 1) : '';
    var clean = function (s) { return s.replace(/[^A-Z0-9!#$%&'()\-@^_`{}~]/g, ''); };
    base = clean(base); ext = clean(ext);
    var needAlias = base.length > 8 || ext.length > 3 || /[a-z]/.test(name) || base !== (dot > 0 ? up.slice(0, dot) : up);
    if (needAlias) base = base.slice(0, 6) + '~1';
    return (base.slice(0, 8).padEnd(8, ' ') + ext.slice(0, 3).padEnd(3, ' '));
  }
  function lfnChecksum(s11) { var sum = 0; for (var i = 0; i < 11; i++) sum = (((sum & 1) << 7) + (sum >> 1) + s11.charCodeAt(i)) & 0xff; return sum; }
  function lfnEntries(longName, s11) {
    var chars = []; for (var i = 0; i < longName.length; i++) chars.push(longName.charCodeAt(i));
    var parts = Math.ceil(chars.length / 13), res = [], ck = lfnChecksum(s11);
    for (var p = parts; p >= 1; p--) {
      var e = new Uint8Array(32); e.fill(0xff); e[0] = p | (p === parts ? 0x40 : 0); e[11] = 0x0f; e[12] = 0; e[13] = ck; e[26] = 0; e[27] = 0;
      var pos = [1, 3, 5, 7, 9, 14, 16, 18, 20, 22, 24, 28, 30];
      for (var j = 0; j < 13; j++) {
        var idx = (p - 1) * 13 + j, c = idx < chars.length ? chars[idx] : (idx === chars.length ? 0 : 0xffff);
        e[pos[j]] = c & 0xff; e[pos[j] + 1] = c >> 8;
      }
      res.push(e);
    }
    return res;
  }
  function dosDateTime(d) {
    var time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    var date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    return [time, date];
  }
  function dirEntry(s11, attr, cluster, size, dt) {
    var e = new Uint8Array(32);
    for (var i = 0; i < 11; i++) e[i] = s11.charCodeAt(i);
    e[11] = attr;
    e[22] = dt[0] & 0xff; e[23] = dt[0] >> 8; e[24] = dt[1] & 0xff; e[25] = dt[1] >> 8;
    e[26] = cluster & 0xff; e[27] = cluster >> 8;
    e[28] = size & 0xff; e[29] = (size >> 8) & 0xff; e[30] = (size >> 16) & 0xff; e[31] = (size >>> 24) & 0xff;
    return e;
  }
  function isAscii83(name) { return /^[A-Z0-9!#$%&'()\-@^_`{}~]{1,8}(\.[A-Z0-9!#$%&'()\-@^_`{}~]{1,3})?$/.test(name); }

  // tree node: {name, dir:bool, children:[], data}
  function buildTree(files) {
    var root = { name: '', dir: true, children: [] };
    files.forEach(function (f) {
      var parts = f.path.split('/').filter(Boolean), node = root;
      for (var i = 0; i < parts.length - 1; i++) {
        var c = node.children.find(function (x) { return x.dir && x.name === parts[i]; });
        if (!c) { c = { name: parts[i], dir: true, children: [] }; node.children.push(c); }
        node = c;
      }
      node.children.push({ name: parts[parts.length - 1], dir: false, data: f.data });
    });
    return root;
  }

  function buildImage(files) {
    var img = new Uint8Array(DISK_SIZE);
    // MBR: one active FAT16-typed (0x06) partition starting at LBA 63, length 16321 sectors (geometry 16 heads x 16 sectors)
    var m = [0x00, 0x01, 0x01, 0x00, 0x06, 0x04, 0x04, 0x10, 0x3f, 0x00, 0x00, 0x00, 0xc1, 0x3f, 0x00, 0x00];
    img.set(m, 446); img[510] = 0x55; img[511] = 0xaa;
    var vbr = b64(VBR_FULL);
    img.set(vbr, PART * BPS);
    var fat = new Fat(img);
    var dt = dosDateTime(new Date(2026, 11, 8, 5, 5, 0));
    var root = buildTree(files);
    var rootEntries = [];
    function clusterOffset(c) { return (DATA_START + (c - 2) * SPC) * BPS; }
    function writeData(data) {
      var cnt = Math.ceil(data.length / CLUSTER); if (cnt === 0) return 0;
      var cl = fat.alloc(cnt);
      for (var i = 0; i < cl.length; i++) img.set(data.subarray(i * CLUSTER, (i + 1) * CLUSTER), clusterOffset(cl[i]));
      return cl[0];
    }
    function entriesFor(node) {
      var list = [];
      node.children.forEach(function (c) {
        var s11;
        if (c.dir) s11 = shortName(c.name);
        else s11 = shortName(c.name);
        if (!isAscii83(c.name)) lfnEntries(c.name, s11).forEach(function (e) { list.push(e); });
        if (c.dir) {
          var sub = entriesFor(c);
          var bytes = new Uint8Array(Math.max(1, Math.ceil((sub.length + 2) * 32 / CLUSTER)) * CLUSTER);
          var dot = dirEntry('.          ', 0x10, 0, 0, dt), dotdot = dirEntry('..         ', 0x10, 0, 0, dt);
          bytes.set(dot, 0); bytes.set(dotdot, 32);
          sub.forEach(function (e, i) { bytes.set(e, 64 + i * 32); });
          var first = writeData(bytes);
          // fix . and .. cluster numbers
          bytes[26] = first & 0xff; bytes[27] = first >> 8;
          var parent = node.cluster || 0;
          bytes[32 + 26] = parent & 0xff; bytes[32 + 27] = parent >> 8;
          img.set(bytes.subarray(0, 64), clusterOffset(first));
          c.cluster = first;
          list.push(dirEntry(s11, 0x10, first, 0, dt));
        } else {
          var fc = writeData(c.data);
          list.push(dirEntry(s11, 0x20, fc, c.data.length, dt));
        }
      });
      return list;
    }
    rootEntries = entriesFor(root);
    rootEntries.forEach(function (e, i) { img.set(e, ROOT_START * BPS + i * 32); });
    fat.write();
    return img.buffer;
  }

  var VBR_FULL = '6zyQTVRPTzQwNDgAAgQBAAIAAsE/+AwAPwAQAAAAAAAAAAAAgAApw0nvBU5PIE5BTUUgICAgRkFUMTIgICD6McCO2I7A/LkAAb4AfL8AgPOl6lYAAAi4AQK7AHy6gAC5AQDNE3IF6gB8AADNGQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAEAAQ8/EAAAAADwQgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVao=';
  window.RPGamesDisk = {
    setVBR: function (s) { VBR_FULL = s; },
    build: async function (base) {
      var jobs = [];
      if (!window.RP_BUNDLE_KEEN) jobs.push(loadScript(base + 'dos/keen.js'));
      if (!window.RP_BUNDLE_WOLF) jobs.push(loadScript(base + 'dos/wolf.js'));
      await Promise.all(jobs);
      var keen = await unzip(b64(window.RP_BUNDLE_KEEN)), wolf = await unzip(b64(window.RP_BUNDLE_WOLF));
      var files = [];
      keen.forEach(function (f) { files.push({ path: 'KEEN/' + f.path, data: f.data }); });
      wolf.forEach(function (f) { files.push({ path: 'WOLF/' + f.path, data: f.data }); });
      for (var t of ['KEEN1-VENDOR.DOC.txt', 'WOLF3D-VENDOR.DOC.txt']) {
        var r = await fetch(base + 'dos/' + encodeURIComponent(t)); if (!r.ok) throw new Error('vendor text ' + t + ' ' + r.status);
        files.push({ path: t, data: new Uint8Array(await r.arrayBuffer()) });
      }
      return buildImage(files);
    }
  };
})();
