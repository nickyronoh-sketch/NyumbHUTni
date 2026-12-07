/* NyumbHUTni — prices and WhatsApp buttons on the Products page.
 *
 * Prices come from the Products tab of the Google Sheet (any product with a price).
 * Change a price there and the website updates. Products without a price show
 * "Ask for price" and an "Ask on WhatsApp" button.
 * If column E ("Old price") is higher than the price, the old price is shown crossed out.
 *
 * Online M-Pesa payment (pay.js) is separate: for products with a price it
 * shows "Pay with M-Pesa" and hides the WhatsApp button.
 */
window.NHShop = true;
(function () {
  var WHATSAPP = '254702468500';
  var cards = document.querySelectorAll('.card[data-pay-id]');
  if (!cards.length) return;

  function fmt(n) { return 'KES ' + Number(n).toLocaleString('en-KE'); }

  // Changes the button's words but keeps the WhatsApp icon.
  function setLabel(btn, text) {
    for (var i = btn.childNodes.length - 1; i >= 0; i--) {
      var n = btn.childNodes[i];
      if (n.nodeType === 3 && n.textContent.trim()) { n.textContent = ' ' + text; return; }
    }
    btn.appendChild(document.createTextNode(' ' + text));
  }

  function show(prices) {
    cards.forEach(function (card) {
      var p = prices[card.getAttribute('data-pay-id')];
      var btn = card.querySelector('.buy-wa');
      if (!btn) return;
      var name = (card.querySelector('h4') || {}).textContent || '';
      var tag = card.querySelector('.price-tag');
      if (!tag) {
        tag = document.createElement('span');
        tag.className = 'price-tag';
        btn.parentNode.parentNode.insertBefore(tag, btn.parentNode);
      }
      if (p) {
        if (p.oldPrice) {
          tag.innerHTML = '<s class="old-price">' + fmt(p.oldPrice) + '</s> ' + fmt(p.price) +
            ' <span class="save">Save ' + fmt(p.oldPrice - p.price) + '</span>';
        } else tag.textContent = fmt(p.price);
        btn.href = 'https://wa.me/' + WHATSAPP + '?text=' +
          encodeURIComponent('Hi NyumbHUTni, I would like to buy: ' + name + ' (' + fmt(p.price) + ')');
      } else {
        tag.innerHTML = '<span class="price-ask">Ask for price</span>';
        setLabel(btn, 'Ask on WhatsApp');
        btn.href = 'https://wa.me/' + WHATSAPP + '?text=' +
          encodeURIComponent('Hi NyumbHUTni, could you tell me the price of: ' + name + '?');
      }
    });
  }

  function load() {
  var url = (typeof NH_PAYMENTS !== 'undefined' && NH_PAYMENTS.endpoint) || '';
  if (!url) return;
  fetch(url + '?action=prices')
    .then(function (r) { return r.json(); })
    .then(function (res) {
      if (!res.prices) return; // backend not updated yet: buttons still work, no prices shown
      var map = {};
      res.prices.forEach(function (p) { map[p.id] = p; });
      show(map);
    })
    .catch(function () {});
  }
  // pay.js (which holds the backend link) loads after this file, so wait for the page.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load);
  else load();
})();
