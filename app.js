'use strict';

const shipments = [
  { id: 'ORD-123456789', from: 'Los Angeles', to: 'New York', status: 'In Transit', placed: '12 Jan, 2025', estimated: '26 Jan, 2025', trackable: true },
  { id: 'ORD-987654321', from: 'Los Angeles', to: 'San Francisco', status: 'Delivered', highlighted: true },
  { id: 'ORD-567890123', from: 'Los Angeles', to: 'Chicago', status: 'Delivered' },
];
const steps = ['Packed', 'Shipped', 'In Transit', 'Delivered'];
const screens = Array.from(document.querySelectorAll('[data-screen]'));
const search = document.querySelector('#shipment-search');
const list = document.querySelector('#shipment-list');
const empty = document.querySelector('#empty-results');
const feedback = document.querySelector('.feedback');
const map = document.querySelector('#shipment-map');
let feedbackTimeout;

function shipmentCard(shipment) {
  const card = document.createElement(shipment.trackable ? 'a' : 'article');
  card.className = 'shipment-card';
  if (shipment.trackable) {
    card.href = '#tracking';
    card.setAttribute('aria-labelledby', shipment.id);
  }
  card.toggleAttribute('data-highlight', Boolean(shipment.highlighted));

  const dates = shipment.placed ? `
    <div><dt>Placed on</dt><dd><time datetime="2025-01-12">${shipment.placed}</time></dd></div>
    <div><dt>Estimated Date</dt><dd><time datetime="2025-01-26">${shipment.estimated}</time></dd></div>` : '';
  const currentStep = steps.indexOf(shipment.status);
  const milestones = shipment.trackable ? `<ol class="milestones" aria-label="Shipment progress">${steps.map((step, index) => `
    <li${index <= currentStep ? ' class="reached"' : ''}${index === currentStep ? ' aria-current="step"' : ''}>
      <span class="milestone-dot" aria-hidden="true"></span><span>${step}</span>
    </li>`).join('')}</ol>` : '';

  card.innerHTML = `
    <div class="shipment-heading">
      <h2 id="${shipment.id}">${shipment.id}</h2>
      <span class="badge${shipment.status === 'In Transit' ? ' badge-transit' : ''}">${shipment.status}</span>
    </div>
    <dl class="fields">
      <div><dt>From</dt><dd>${shipment.from}</dd></div>
      <div><dt>To</dt><dd>${shipment.to}</dd></div>
      ${dates}
    </dl>
    ${milestones}`;
  return card;
}

const records = shipments.map(shipment => ({
  card: shipmentCard(shipment),
  terms: [shipment.id, shipment.from, shipment.to, shipment.status, shipment.placed, shipment.estimated].join(' ').toLowerCase(),
}));
list.replaceChildren(...records.map(record => record.card));

search.addEventListener('input', () => {
  const terms = search.value.toLowerCase().trim().split(/\s+/);
  for (const record of records) {
    record.card.hidden = !terms.every(term => record.terms.includes(term));
  }
  empty.hidden = records.some(record => !record.card.hidden);
});

function showScreen(moveFocus) {
  const route = location.hash.slice(1);
  const current = screens.find(screen => screen.dataset.screen === route) ?? screens[0];
  for (const screen of screens) screen.hidden = screen !== current;
  feedback.textContent = '';
  document.querySelector('meta[name="theme-color"]').content = current === screens[0] ? '#080808' : '#161616';
  window.scrollTo(0, 0);
  if (moveFocus) current.querySelector('h1').focus({ preventScroll: true });
}

function announce(message) {
  clearTimeout(feedbackTimeout);
  feedback.textContent = message;
  feedbackTimeout = setTimeout(() => { feedback.textContent = ''; }, 3000);
}

window.addEventListener('hashchange', () => showScreen(true));
document.querySelectorAll('[data-feedback]').forEach(button => {
  button.addEventListener('click', () => announce(button.dataset.feedback));
});
document.querySelectorAll('[data-search]').forEach(button => {
  button.addEventListener('click', () => search.focus());
});
document.querySelector('[data-home]').addEventListener('click', () => window.scrollTo(0, 0));
document.querySelector('#live-tracking').addEventListener('click', () => {
  map.focus();
  map.scrollIntoView({ block: 'nearest' });
  announce('Showing the demo shipment route.');
});

function drawMap(canvas) {
  const context = canvas.getContext('2d');
  context.scale(2, 2);
  context.fillStyle = '#212323';
  context.fillRect(0, 0, 300, 194);
  context.lineCap = 'round';
  context.lineJoin = 'round';

  function path(points, color, width) {
    context.beginPath();
    context.moveTo(...points[0]);
    for (const point of points.slice(1)) context.lineTo(...point);
    if (width) {
      context.strokeStyle = color;
      context.lineWidth = width;
      context.stroke();
    } else {
      context.fillStyle = color;
      context.fill();
    }
  }

  // Each neighborhood follows a different street alignment.
  const neighborhoods = [
    { x: 12, y: 11, angle: -.16, columns: 7, rows: 6, block: 11 },
    { x: 112, y: -21, angle: .37, columns: 8, rows: 6, block: 13 },
    { x: 193, y: -17, angle: -.39, columns: 10, rows: 8, block: 10 },
    { x: 98, y: 55, angle: .37, columns: 9, rows: 8, block: 12 },
    { x: 15, y: 98, angle: .45, columns: 7, rows: 9, block: 11 },
    { x: 198, y: 96, angle: -.52, columns: 11, rows: 11, block: 10 },
  ];

  for (const { x, y, angle, columns, rows, block } of neighborhoods) {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    const corners = Array.from({ length: rows }, (_, row) => Array.from({ length: columns }, (_, column) => [
      column * block + Math.sin(column * 9 + row * 2) * 1.65,
      row * block * .78 + Math.cos(row * 8 + column * 2) * 1.5,
    ]));
    corners.forEach((row, rowIndex) => row.forEach((point, column) => {
      const streetColor = (column + rowIndex) % 6 === 0 ? '#505252' : '#3c3f3f';
      if (column + 1 < columns && (column * 7 + rowIndex * 3) % 13 !== 1) path([point, row[column + 1]], streetColor, .7);
      if (rowIndex + 1 < rows && (column * 3 + rowIndex * 5) % 11 !== 1) path([point, corners[rowIndex + 1][column]], streetColor, .7);
    }));
    context.restore();
  }

  path([[61, 58], [83, 53], [95, 68], [83, 79], [65, 75]], '#272d28');
  path([[134, 87], [155, 92], [152, 103], [133, 98]], '#2a302b');
  path([[245, 18], [265, 14], [280, 25], [257, 33]], '#282f2c');
  path([[5, 194], [22, 167], [19, 148], [13, 130], [9, 104], [-3, 90], [-4, 195]], '#303c3e');
  path([[3, -8], [24, 20], [29, 49], [22, 70], [27, 96], [38, 115], [34, 141], [24, 162], [30, 195]], '#303e40', 12);
  path([[90, -5], [107, 16], [139, 31], [161, 48], [203, 50], [243, 66], [263, 84], [308, 102]], '#303b3d', 7);
  path([[139, 30], [137, 59], [118, 80], [116, 102], [102, 121], [93, 147], [95, 194]], '#2c3739', 6);
  path([[216, 53], [213, 92], [206, 118], [217, 145], [225, 175], [247, 194]], '#303b3d', 6);

  const avenues = [
    [[-4, 26], [38, 19], [67, 24], [91, 31], [124, 50], [143, 71], [180, 83], [206, 91], [236, 109], [255, 134], [279, 162], [302, 175]],
    [[15, 192], [41, 161], [61, 139], [71, 113], [78, 91], [104, 78], [128, 68], [149, 53], [171, 27], [184, -3]],
    [[-5, 155], [22, 135], [51, 122], [75, 128], [105, 137], [136, 148], [171, 168], [196, 171], [215, 159], [246, 141], [273, 117], [307, 114]],
    [[31, -6], [47, 22], [50, 38], [45, 59], [57, 80], [53, 100], [44, 117], [55, 138], [56, 161], [73, 179], [87, 194]],
    [[233, -6], [222, 20], [216, 40], [223, 60], [248, 75], [270, 92], [282, 120], [290, 150], [296, 194]],
    [[4, 82], [43, 81], [64, 91], [97, 102], [125, 118], [147, 119], [177, 129], [201, 131], [225, 126], [249, 116]],
    [[152, 197], [162, 168], [167, 143], [174, 118], [187, 97], [198, 77], [201, 53], [196, 26]],
  ];
  for (const avenue of avenues) path(avenue, '#5a5b57', 1.05);

  const start = [71, 39];
  const end = [248, 140];
  path([start, [68, 64], [63, 86], [60, 116], [65, 123], [87, 126], [103, 136]], '#9c9d91', 1.25);
  path([[103, 136], [125, 144], [142, 152], [166, 161], [183, 140], [190, 132], [204, 143], [216, 155], [229, 148], end], '#c6f432', 1.5);

  for (const [x, y] of [start, end]) {
    context.beginPath();
    context.arc(x, y, 2.45, 0, 2 * Math.PI);
    context.fillStyle = '#c6f432';
    context.fill();
    context.strokeStyle = '#212323';
    context.lineWidth = .8;
    context.stroke();
  }
}

drawMap(map.querySelector('canvas'));
showScreen(false);
