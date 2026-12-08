/* NyumbHUTni — "Pay with M-Pesa" button and checkout window.
 *
 * SWITCH: payments stay hidden until both settings below are filled in.
 *   enabled  -> set to true when you are ready to show the button
 *   endpoint -> the Google Apps Script web app link (ends in /exec)
 *
 * Prices are NOT stored here. They come from the "Products" tab of the
 * Google Sheet, so you can change a price without touching the website.
 */
var NH_PAYMENTS = {
  enabled: true,
  endpoint: 'https://script.google.com/macros/s/AKfycbxkvbLiv6Ip-_6Nx_nN5cUoEGOT6Fv3ppi-fC3hS9bdgRRP9cMbPcQBoLAKBPTI3MxZsA/exec',
  // testOnly: true  -> buttons only appear when the page address ends in ?paytest
  //                    (e.g. nyumbhutni.co.ke/products.html?paytest), so customers don't see them yet.
  // testOnly: false -> buttons appear for everyone (use when going live).
  testOnly: false
};

(function () {
  if (!NH_PAYMENTS.enabled || !NH_PAYMENTS.endpoint) return;
  if (NH_PAYMENTS.testOnly && window.location.search.indexOf('paytest') === -1) return;

  var cards = document.querySelectorAll('[data-pay-id]');
  var sponsorPage = !!document.querySelector('[data-sponsor-id]');
  if (!cards.length && !sponsorPage) return;

  var css = '' +
    '.pay-btn{background:#2e7d32;border-color:#2e7d32;margin-left:6px}' +
    '.pay-btn:hover{background:#25652a;border-color:#25652a}' +
    '.price-tag{display:block;font-weight:700;color:var(--brown);padding:0 16px;margin:0 0 10px}' +
    '.pay-overlay{position:fixed;inset:0;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center;z-index:100;padding:16px}' +
    '.pay-overlay.open{display:flex}' +
    '.pay-box{background:#fff;border-radius:12px;max-width:420px;width:100%;padding:24px;position:relative;max-height:90vh;overflow:auto}' +
    '.pay-box h3{margin:0 0 4px;color:var(--brown)}' +
    '.pay-box .pay-total{font-size:1.3rem;font-weight:700;margin:10px 0 16px}' +
    '.pay-box form{gap:10px}' +
    '.pay-close{position:absolute;top:8px;right:12px;background:none;border:0;font-size:1.6rem;cursor:pointer;color:#666;padding:4px}' +
    '.pay-msg{margin-top:12px;padding:12px;border-radius:8px;display:none}' +
    '.pay-msg.info{display:block;background:var(--blue-light)}' +
    '.pay-msg.ok{display:block;background:#e7f5e9;color:#1b5e20}' +
    '.pay-msg.err{display:block;background:#fdecea;color:#b71c1c}' +
    '.pay-note{font-size:.85rem;color:var(--muted)}' +
    '.promo-row{display:flex;gap:8px;align-items:flex-end}.promo-row label{flex:1}' +
    '.promo-row .btn{white-space:nowrap}' +
    '.promo-msg{font-size:.85rem;margin:-4px 0 0}.promo-msg.ok{color:#1b5e20}.promo-msg.err{color:#b71c1c}' +
    '.pay-deliv{border:1px solid #ddd;border-radius:8px;padding:10px 12px;margin:0}' +
    '.pay-deliv legend{font-weight:600;padding:0 4px}' +
    '.pay-deliv .opt{display:flex;flex-direction:row;align-items:center;gap:8px;margin:4px 0;font-weight:400}' +
    '.pay-deliv .opt input{width:auto;margin:0}' +
    '.pay-deliv textarea{width:100%;min-height:60px;margin-top:6px;font:inherit;padding:8px;box-sizing:border-box}' +
    '.promo-bar{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);background:#1b5e20;color:#fff;' +
      'padding:10px 40px 10px 16px;border-radius:24px;z-index:90;font-size:.95rem;box-shadow:0 4px 14px rgba(0,0,0,.25);max-width:calc(100% - 32px)}' +
    '.promo-bar button{position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:0;color:#fff;font-size:1.3rem;cursor:pointer}' +
    '.pay-was{text-decoration:line-through;color:var(--muted);font-weight:400;font-size:1rem;margin-right:6px}';
  css += '.focus-bar{margin:24px auto 8px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}' +
    '.focus-one .grid{display:block}.focus-one .card{max-width:440px;margin:0 auto}';
  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  // ---------- Single-product view: products.html?item=water-filter ----------
  // Shows only that product (for marketing links), with a button back to all products.
  (function focusItem() {
    var item = '';
    try { item = (new URLSearchParams(window.location.search).get('item') || '').trim(); } catch (e) { return; }
    if (!item) return;
    var card = document.querySelector('[data-pay-id="' + item.replace(/[^a-z0-9-]/gi, '') + '"]');
    var section = card && card.closest('section');
    var main = section && section.parentElement;
    if (!card || !main) return;
    Array.prototype.forEach.call(main.children, function (el) {
      if (el !== section) el.style.display = 'none';
    });
    Array.prototype.forEach.call(card.parentElement.children, function (el) {
      if (el !== card) el.style.display = 'none';
    });
    var det = card.closest('details');
    if (det) {
      det.open = true;
      var sum = det.querySelector('summary');
      if (sum) sum.style.display = 'none';
    }
    section.classList.add('focus-one');
    var bar = document.createElement('div');
    bar.className = 'focus-bar';
    var all = document.createElement('a');
    all.className = 'btn small';
    all.href = 'products.html';
    all.textContent = '\u2190 See all products';
    bar.appendChild(all);
    section.insertBefore(bar, section.firstChild);
    window.scrollTo(0, 0);
  })();

  // ---------- Checkout window ----------
  var overlay = document.createElement('div');
  overlay.className = 'pay-overlay';
  overlay.innerHTML =
    '<div class="pay-box" role="dialog" aria-modal="true" aria-labelledby="payTitle">' +
      '<button class="pay-close" type="button" aria-label="Close">&times;</button>' +
      '<h3 id="payTitle">Pay with M-Pesa</h3>' +
      '<div id="payProduct"></div>' +
      '<div class="pay-total" id="payTotal"></div>' +
      '<form id="payForm">' +
        '<label><span id="payQtyLabel">Quantity</span><input id="payQty" type="number" min="1" max="50" value="1" required /></label>' +
        '<label><span id="payNameLabel">Your name</span><input id="payName" type="text" maxlength="80" required /></label>' +
        '<label>M-Pesa phone number<input id="payPhone" type="tel" placeholder="0712 345 678" required /></label>' +
        '<fieldset class="pay-deliv" id="delivBox"><legend>Delivery</legend>' +
          '<label class="opt"><input type="radio" name="payDeliv" value="deliver" checked /> Deliver to me</label>' +
          '<label class="opt"><input type="radio" name="payDeliv" value="pickup" /> I will pick up at the shop (B05, opposite NCPB Stores, Bomet)</label>' +
          '<label id="locWrap">Delivery location<textarea id="payLoc" maxlength="200" placeholder="Town, area and a nearby landmark"></textarea></label>' +
        '</fieldset>' +
        '<div class="promo-row" id="promoRow"><label>Promo code (optional)<input id="payPromo" type="text" maxlength="30" autocomplete="off" /></label>' +
          '<button type="button" class="btn small" id="promoApply">Apply</button></div>' +
        '<p class="promo-msg" id="promoMsg"></p>' +
        '<button type="submit" class="btn" id="paySubmit">Send M-Pesa prompt</button>' +
        '<p class="pay-note">You will receive a prompt on your phone. Enter your M-Pesa PIN to complete payment.</p>' +
      '</form>' +
      '<div class="pay-msg" id="payMsg"></div>' +
    '</div>';
  document.body.appendChild(overlay);

  var $ = function (id) { return document.getElementById(id); };
  var current = null, pollTimer = null, prices = {}, sponsorMode = false, promo = null;

  // A promo link like products.html?code=BECKY001 fills the code in automatically at checkout.
  var linkCode = '';
  try {
    var q = new URLSearchParams(window.location.search);
    linkCode = (q.get('code') || q.get('promo') || '').trim().toUpperCase().slice(0, 30);
    if (linkCode) sessionStorage.setItem('nhPromo', linkCode);
    else linkCode = sessionStorage.getItem('nhPromo') || '';
  } catch (e) {}
  if (linkCode && cards.length) {
    var bar = document.createElement('div');
    bar.className = 'promo-bar';
    bar.innerHTML = 'Promo code <strong></strong> will be applied at checkout.<button type="button" aria-label="Close">&times;</button>';
    bar.querySelector('strong').textContent = linkCode;
    bar.querySelector('button').addEventListener('click', function () { bar.remove(); });
    document.body.appendChild(bar);
  }

  function fmt(n) { return 'KES ' + Number(n).toLocaleString('en-KE'); }
  function msg(type, text) { var m = $('payMsg'); m.className = 'pay-msg ' + type; m.textContent = text; }
  function updateTotal() {
    var q = Math.max(1, parseInt($('payQty').value, 10) || 1);
    if (promo && promo.discount > 0) {
      var unit = Math.max(1, current.price - promo.discount);
      $('payTotal').innerHTML = 'Total: <span class="pay-was">' + fmt(current.price * q) + '</span>' + fmt(unit * q);
    } else {
      $('payTotal').textContent = 'Total: ' + fmt(current.price * q);
    }
  }

  function delivery() {
    var r = overlay.querySelector('input[name="payDeliv"]:checked');
    return r ? r.value : 'deliver';
  }
  function updateDelivery() {
    var d = delivery() === 'deliver';
    $('locWrap').style.display = d ? '' : 'none';
    $('payLoc').required = d && !sponsorMode;
  }

  function promoMsg(type, text) { var m = $('promoMsg'); m.className = 'promo-msg ' + type; m.textContent = text; }

  function applyPromo(silent) {
    silent = silent === true;
    var code = $('payPromo').value.trim();
    promo = null;
    if (!code) { promoMsg('', ''); updateTotal(); return; }
    promoMsg('', 'Checking code…');
    fetch(NH_PAYMENTS.endpoint + '?action=promo&code=' + encodeURIComponent(code) +
      '&product=' + encodeURIComponent(current.id))
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if ($('payPromo').value.trim().toUpperCase() !== code.toUpperCase()) return; // code changed meanwhile
        if (!res.ok) {
          if (silent) { $('payPromo').value = ''; promoMsg('', ''); } // link code doesn't cover this product
          else promoMsg('err', res.error || 'That promo code is not valid.');
          updateTotal(); return;
        }
        promo = { code: res.code, discount: Number(res.discount) || 0 };
        promoMsg('ok', promo.discount > 0
          ? 'Code ' + promo.code + ' applied: ' + fmt(promo.discount) + ' off each item.'
          : 'Code ' + promo.code + ' applied.');
        updateTotal();
      })
      .catch(function () { promoMsg('err', 'Could not check the code. Please try again.'); });
  }

  function open(product, opts) {
    current = product;
    sponsorMode = !!(opts && opts.sponsor);
    $('payTitle').textContent = sponsorMode ? 'Sponsor with M-Pesa' : 'Pay with M-Pesa';
    $('payQtyLabel').textContent = sponsorMode ? 'How many would you like to sponsor?' : 'Quantity';
    $('payNameLabel').textContent = sponsorMode ? 'Your name (sponsor)' : 'Your name';
    $('payProduct').textContent = product.name + ' — ' + fmt(product.price) + ' each';
    $('payQty').value = 1;
    promo = null;
    $('payPromo').value = '';
    promoMsg('', '');
    $('promoRow').style.display = sponsorMode ? 'none' : '';
    if (linkCode && !sponsorMode) { $('payPromo').value = linkCode; applyPromo(true); }
    $('delivBox').style.display = sponsorMode ? 'none' : '';
    overlay.querySelector('input[name="payDeliv"][value="deliver"]').checked = true;
    updateDelivery();
    $('payForm').style.display = '';
    $('payMsg').className = 'pay-msg';
    $('paySubmit').disabled = false;
    updateTotal();
    overlay.classList.add('open');
    $('payName').focus();
  }
  function close() { overlay.classList.remove('open'); clearInterval(pollTimer); }

  overlay.querySelector('.pay-close').addEventListener('click', close);
  overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  $('payQty').addEventListener('input', updateTotal);
  $('promoApply').addEventListener('click', function () { applyPromo(); });
  overlay.querySelectorAll('input[name="payDeliv"]').forEach(function (r) { r.addEventListener('change', updateDelivery); });
  $('payPromo').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); applyPromo(); } });
  $('payPromo').addEventListener('input', function () { if (promo) { promo = null; promoMsg('', ''); updateTotal(); } });

  $('payForm').addEventListener('submit', function (e) {
    e.preventDefault();
    if (!sponsorMode && delivery() === 'deliver' && $('payLoc').value.trim().length < 3) {
      msg('err', 'Please tell us where to deliver: town, area and a landmark.');
      $('payLoc').focus();
      return;
    }
    $('paySubmit').disabled = true;
    msg('info', 'Sending the M-Pesa prompt to your phone…');
    fetch(NH_PAYMENTS.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // avoids a browser pre-check Google doesn't support
      body: JSON.stringify({
        productId: current.id,
        qty: $('payQty').value,
        name: $('payName').value,
        phone: $('payPhone').value,
        promo: sponsorMode ? '' : $('payPromo').value.trim(),
        delivery: sponsorMode ? '' : delivery(),
        location: (sponsorMode || delivery() !== 'deliver') ? '' : $('payLoc').value.trim()
      })
    })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res.ok) { msg('err', res.error || 'Something went wrong. Please try again.'); $('paySubmit').disabled = false; return; }
        $('payForm').style.display = 'none';
        msg('info', 'Check your phone and enter your M-Pesa PIN to pay ' + fmt(res.amount) + '. Waiting for confirmation…' +
          (res.mode === 'mock' ? ' (Practice mode: no real money.)' : ''));
        poll(res.orderId);
      })
      .catch(function () { msg('err', 'Could not connect. Please check your internet and try again.'); $('paySubmit').disabled = false; });
  });

  function poll(orderId) {
    var tries = 0;
    clearInterval(pollTimer);
    pollTimer = setInterval(function () {
      tries++;
      fetch(NH_PAYMENTS.endpoint + '?action=status&order=' + encodeURIComponent(orderId))
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (res.status === 'PAID') {
            clearInterval(pollTimer);
            msg('ok', sponsorMode
              ? 'Thank you for your sponsorship! M-Pesa receipt: ' + res.receipt + '. Your reference is ' + orderId +
                '. We will let you know when your sponsorship has been delivered.'
              : 'Payment received. Thank you for shopping with NyumbHUTni! M-Pesa receipt: ' + res.receipt +
                '. Order number: ' + orderId + '. Our team will contact you shortly by phone or WhatsApp to confirm delivery, ' +
                'or you can pick up at our shop. Please keep this order number');
            document.dispatchEvent(new CustomEvent('nh:paid', { detail: { productId: current.id } }));
          } else if (res.status === 'FAILED') {
            clearInterval(pollTimer);
            msg('err', 'Payment was not completed (' + (res.message || 'cancelled') + '). You can close this and try again.');
          }
        })
        .catch(function () {});
      if (tries >= 30) { // about 90 seconds
        clearInterval(pollTimer);
        msg('err', 'We have not received confirmation yet. If you entered your PIN, please call +254 702 468 500 with order number ' + orderId + '.');
      }
    }, 3000);
  }

  // Let other pages (e.g. Sponsor) open this checkout window.
  window.NHPay = { open: open, fmt: fmt };
  document.dispatchEvent(new Event('nh:payready'));
  if (!cards.length) return;

  // ---------- Add buttons for products that have an online price ----------
  fetch(NH_PAYMENTS.endpoint + '?action=products')
    .then(function (r) { return r.json(); })
    .then(function (res) {
      (res.products || []).forEach(function (p) { prices[p.id] = p; });
      cards.forEach(function (card) {
        var p = prices[card.getAttribute('data-pay-id')];
        if (!p) return; // no price set in the sheet: keep "Request a Quote" only
        var quoteBtn = card.querySelector('.btn');
        if (!window.NHShop) { // shop.js shows prices itself
          var tag = document.createElement('span');
          tag.className = 'price-tag';
          tag.textContent = fmt(p.price);
          quoteBtn.parentNode.parentNode.insertBefore(tag, quoteBtn.parentNode);
        }
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn small pay-btn';
        btn.textContent = 'Pay with M-Pesa';
        btn.addEventListener('click', function () { open(p); });
        quoteBtn.parentNode.appendChild(btn);
        // Priced items are paid online only: hide the WhatsApp button for them.
        quoteBtn.style.display = 'none';
        btn.style.marginLeft = '0';
      });
    })
    .catch(function () { /* backend unreachable: page simply shows quote buttons */ });
})();
