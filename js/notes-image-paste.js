/* 题库笔记图片粘贴、压缩存储 (IndexedDB)、渲染水合与点击放大查看模块 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NotesImageStore = api;
})(typeof window !== 'undefined' ? window : null, function (global) {
  'use strict';

  var DB_NAME = 'kaoyan_tiku_notes_media_v1';
  var STORE_NAME = 'images';
  var FALLBACK_PREFIX = 'kaoyan_notes_img_fb_';
  var PLACEHOLDER_GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  var MAX_DIM = 1600;
  var JPEG_QUALITY = 0.88;
  var DIRECT_KEEP_BYTES = 100 * 1024; // 小于 100KB 的 PNG/GIF 截图直接无损保留

  var memCache = new Map();
  var dbPromise = null;
  var preloaded = false;
  var zoomOverlay = null;

  function genImageId() {
    return 'nimg_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve) {
      if (!global || !global.indexedDB) {
        resolve(null);
        return;
      }
      try {
        var req = global.indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function (event) {
          var db = event.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = function (event) {
          resolve(event.target.result);
        };
        req.onerror = function () {
          resolve(null);
        };
      } catch (e) {
        resolve(null);
      }
    });
    return dbPromise;
  }

  function readFallbackImages() {
    if (!global || !global.localStorage) return;
    try {
      for (var i = 0; i < global.localStorage.length; i++) {
        var k = global.localStorage.key(i);
        if (k && k.indexOf(FALLBACK_PREFIX) === 0) {
          var id = k.substring(FALLBACK_PREFIX.length);
          var val = global.localStorage.getItem(k);
          if (id && val && val.indexOf('data:image/') === 0) {
            memCache.set(id, val);
          }
        }
      }
    } catch (e) {}
  }

  function preloadAll() {
    if (preloaded) return Promise.resolve();
    preloaded = true;
    readFallbackImages();
    return openDb().then(function (db) {
      if (!db) return;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(STORE_NAME, 'readonly');
          var store = tx.objectStore(STORE_NAME);
          var req = store.getAll();
          req.onsuccess = function () {
            var rows = req.result || [];
            for (var i = 0; i < rows.length; i++) {
              var row = rows[i];
              if (row && row.id && row.dataUrl) {
                memCache.set(row.id, row.dataUrl);
              }
            }
            resolve();
          };
          req.onerror = function () { resolve(); };
        } catch (e) {
          resolve();
        }
      });
    });
  }

  function getImage(id) {
    if (!id) return Promise.resolve('');
    if (memCache.has(id)) return Promise.resolve(memCache.get(id));
    readFallbackImages();
    if (memCache.has(id)) return Promise.resolve(memCache.get(id));

    return openDb().then(function (db) {
      if (!db) return '';
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(STORE_NAME, 'readonly');
          var req = tx.objectStore(STORE_NAME).get(id);
          req.onsuccess = function () {
            var res = req.result;
            if (res && res.dataUrl) {
              memCache.set(id, res.dataUrl);
              resolve(res.dataUrl);
            } else {
              resolve('');
            }
          };
          req.onerror = function () { resolve(''); };
        } catch (e) {
          resolve('');
        }
      });
    });
  }

  function persistImage(id, dataUrl) {
    memCache.set(id, dataUrl);
    return openDb().then(function (db) {
      if (db) {
        return new Promise(function (resolve) {
          try {
            var tx = db.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).put({ id: id, dataUrl: dataUrl, ts: Date.now() });
            tx.oncomplete = function () { resolve(true); };
            tx.onerror = function () {
              tryFallbackStore(id, dataUrl);
              resolve(false);
            };
          } catch (e) {
            tryFallbackStore(id, dataUrl);
            resolve(false);
          }
        });
      }
      tryFallbackStore(id, dataUrl);
      return true;
    });
  }

  function tryFallbackStore(id, dataUrl) {
    if (!global || !global.localStorage) return;
    try {
      global.localStorage.setItem(FALLBACK_PREFIX + id, dataUrl);
    } catch (e) {
      console.warn('[notes-image] fallback localStorage write skipped:', e);
    }
  }

  function readBlobAsDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || '')); };
      reader.onerror = function () { reject(new Error('图片读取失败')); };
      reader.readAsDataURL(blob);
    });
  }

  function compressImageBlob(blob) {
    return readBlobAsDataUrl(blob).then(function (rawUrl) {
      if (!rawUrl || rawUrl.indexOf('data:image/') !== 0) {
        throw new Error('不支持的图片格式');
      }
      var mime = (blob && blob.type) || '';
      var size = (blob && blob.size) || rawUrl.length;
      // 保留动图 GIF 及小体积高清截图原图
      if (mime === 'image/gif' || (size > 0 && size <= DIRECT_KEEP_BYTES)) {
        return rawUrl;
      }
      if (typeof document === 'undefined' || typeof Image === 'undefined') {
        return rawUrl;
      }

      return new Promise(function (resolve) {
        var img = new Image();
        img.onload = function () {
          try {
            var w = img.naturalWidth || img.width || 0;
            var h = img.naturalHeight || img.height || 0;
            if (!w || !h) { resolve(rawUrl); return; }

            var scale = 1;
            if (w > MAX_DIM || h > MAX_DIM) {
              scale = Math.min(MAX_DIM / w, MAX_DIM / h);
            }
            var targetW = Math.max(1, Math.round(w * scale));
            var targetH = Math.max(1, Math.round(h * scale));

            var canvas = document.createElement('canvas');
            canvas.width = targetW;
            canvas.height = targetH;
            var ctx = canvas.getContext('2d');
            if (!ctx) { resolve(rawUrl); return; }
            // PNG 透明底转白底，避免 JPEG 黑背景
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, targetW, targetH);
            ctx.drawImage(img, 0, 0, targetW, targetH);

            var webpUrl = canvas.toDataURL('image/webp', JPEG_QUALITY);
            if (webpUrl && webpUrl.indexOf('data:image/webp') === 0 && webpUrl.length < rawUrl.length) {
              resolve(webpUrl);
              return;
            }
            var jpgUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
            if (jpgUrl && jpgUrl.length < rawUrl.length) {
              resolve(jpgUrl);
              return;
            }
            resolve(rawUrl);
          } catch (e) {
            resolve(rawUrl);
          }
        };
        img.onerror = function () { resolve(rawUrl); };
        img.src = rawUrl;
      });
    });
  }

  function saveImageBlob(blob) {
    return compressImageBlob(blob).then(function (dataUrl) {
      var id = genImageId();
      return persistImage(id, dataUrl).then(function () {
        return { id: id, dataUrl: dataUrl };
      });
    });
  }

  /**
   * 将 marked 输出的 <img src="noteimg://id" ...> 解析为安全的 data-note-img 属性和可用 src，
   * 以兼容 DOMPurify 默认协议白名单，并支持后续异步 IndexedDB 水合。
   */
  function resolveHtmlImages(html) {
    if (!html || typeof html !== 'string' || html.indexOf('noteimg://') === -1) {
      return html;
    }
    return html.replace(/src=(["'])noteimg:\/\/([a-zA-Z0-9_-]+)\1/g, function (_, quote, id) {
      var cached = memCache.get(id);
      var srcVal = cached || PLACEHOLDER_GIF;
      return 'data-note-img=' + quote + id + quote + ' loading="lazy" src=' + quote + srcVal + quote;
    });
  }

  function ensureZoomOverlay() {
    if (typeof document === 'undefined') return null;
    if (zoomOverlay && document.body.contains(zoomOverlay)) return zoomOverlay;
    zoomOverlay = document.createElement('div');
    zoomOverlay.id = 'noteImgZoomModal';
    zoomOverlay.className = 'note-img-zoom-overlay';
    zoomOverlay.innerHTML =
      '<div class="note-img-zoom-inner">' +
        '<button type="button" class="note-img-zoom-close" aria-label="关闭大图">✕</button>' +
        '<img class="note-img-zoom-pic" src="" alt="笔记大图预览">' +
      '</div>';
    zoomOverlay.addEventListener('click', function (e) {
      if (e.target === zoomOverlay || e.target.closest('.note-img-zoom-close')) {
        closeZoomModal();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && zoomOverlay && zoomOverlay.classList.contains('show')) {
        closeZoomModal();
      }
    });
    document.body.appendChild(zoomOverlay);
    return zoomOverlay;
  }

  function openZoomModal(src, alt) {
    if (!src || src === PLACEHOLDER_GIF) return;
    var overlay = ensureZoomOverlay();
    if (!overlay) return;
    var img = overlay.querySelector('.note-img-zoom-pic');
    if (img) {
      img.src = src;
      img.alt = alt || '笔记大图预览';
    }
    overlay.classList.add('show');
  }

  function closeZoomModal() {
    if (!zoomOverlay) return;
    zoomOverlay.classList.remove('show');
  }

  function hydrateImages(container) {
    if (!container || typeof container.querySelectorAll !== 'function') return;
    var imgs = container.querySelectorAll('img');
    imgs.forEach(function (img) {
      var id = img.getAttribute('data-note-img');
      if (id) {
        img.classList.add('note-pasted-img');
        if (!img.getAttribute('src') || img.getAttribute('src') === PLACEHOLDER_GIF) {
          img.classList.add('is-loading');
          getImage(id).then(function (dataUrl) {
            img.classList.remove('is-loading');
            if (dataUrl) {
              img.src = dataUrl;
            }
          });
        }
      }
      if (!img.dataset.zoomBound) {
        img.dataset.zoomBound = '1';
        img.addEventListener('click', function (e) {
          e.stopPropagation();
          openZoomModal(img.src, img.alt);
        });
      }
    });
  }

  function extractImagesFromClipboard(clipboardData) {
    var files = [];
    if (!clipboardData) return files;
    if (clipboardData.items && clipboardData.items.length) {
      for (var i = 0; i < clipboardData.items.length; i++) {
        var item = clipboardData.items[i];
        if (item.kind === 'file' && item.type && item.type.indexOf('image/') === 0) {
          var f = item.getAsFile();
          if (f) files.push(f);
        }
      }
    }
    if (!files.length && clipboardData.files && clipboardData.files.length) {
      for (var j = 0; j < clipboardData.files.length; j++) {
        var cf = clipboardData.files[j];
        if (cf && cf.type && cf.type.indexOf('image/') === 0) {
          files.push(cf);
        }
      }
    }
    return files;
  }

  function extractImagesFromFileList(fileList) {
    var files = [];
    if (!fileList || !fileList.length) return files;
    for (var i = 0; i < fileList.length; i++) {
      var f = fileList[i];
      if (f && f.type && f.type.indexOf('image/') === 0) {
        files.push(f);
      }
    }
    return files;
  }

  function insertMarkdownAtCursor(textarea, snippet) {
    if (!textarea) return;
    var val = textarea.value || '';
    var start = typeof textarea.selectionStart === 'number' ? textarea.selectionStart : val.length;
    var end = typeof textarea.selectionEnd === 'number' ? textarea.selectionEnd : val.length;

    var before = val.substring(0, start);
    var after = val.substring(end);
    var needLeadNewline = before.length > 0 && !before.endsWith('\n');
    var needTrailNewline = after.length > 0 && !after.startsWith('\n');
    var inserted = (needLeadNewline ? '\n' : '') + snippet + (needTrailNewline ? '\n' : '');

    textarea.value = before + inserted + after;
    var newCaret = (before + inserted).length;
    textarea.selectionStart = newCaret;
    textarea.selectionEnd = newCaret;
  }

  function exportAllImages() {
    return preloadAll().then(function () {
      var out = {};
      memCache.forEach(function (val, key) {
        out[key] = val;
      });
      return out;
    });
  }

  function importAllImages(map, overwrite) {
    if (!map || typeof map !== 'object') return Promise.resolve(0);
    var keys = Object.keys(map);
    var tasks = [];
    var count = 0;
    return openDb().then(function (db) {
      keys.forEach(function (id) {
        var val = map[id];
        if (!id || typeof val !== 'string' || val.indexOf('data:image/') !== 0) return;
        if (!overwrite && memCache.has(id)) return;
        count++;
        memCache.set(id, val);
        if (db) {
          tasks.push(persistImage(id, val));
        } else {
          tryFallbackStore(id, val);
        }
      });
      return Promise.all(tasks).then(function () { return count; });
    });
  }

  // 启动时预热内存缓存，实现笔记图片同步瞬时渲染
  preloadAll();

  return {
    preloadAll: preloadAll,
    saveImageBlob: saveImageBlob,
    getImage: getImage,
    resolveHtmlImages: resolveHtmlImages,
    hydrateImages: hydrateImages,
    extractImagesFromClipboard: extractImagesFromClipboard,
    extractImagesFromFileList: extractImagesFromFileList,
    insertMarkdownAtCursor: insertMarkdownAtCursor,
    exportAllImages: exportAllImages,
    importAllImages: importAllImages,
    openZoomModal: openZoomModal,
    closeZoomModal: closeZoomModal
  };
});
