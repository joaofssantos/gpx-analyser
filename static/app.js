let seriesGlobal = [];
let climbsGlobal = [];
let selectedClimbIdx = null;
let currentSort = { column: null, direction: 'asc' };

async function analyze() {
  const fileInput = document.getElementById('gpxFile');
  if (!fileInput.files.length) { alert('Selecione um arquivo GPX'); return; }
  const form = new FormData();
  form.append('file', fileInput.files[0]);
  
  try {
    const res = await fetch('/upload-gpx', { method: 'POST', body: form });
    
    if (!res.ok) {
      const errorData = await res.json();
      alert('Erro: ' + (errorData.error || 'Erro desconhecido'));
      console.error('Erro na resposta:', errorData);
      return;
    }
    
    const data = await res.json();
    if (data.error) { 
      alert(data.error); 
      console.error('Erro nos dados:', data.error);
      return; 
    }
    
    seriesGlobal = data.altimetry_series;
    climbsGlobal = data.climbs;
    selectedClimbIdx = null;
    renderSummary(data.summary);
    renderMap(data.points, climbsGlobal);
    renderChart(seriesGlobal, climbsGlobal);
    renderClimbs(climbsGlobal);
  } catch (error) {
    alert('Erro ao processar arquivo: ' + error.message);
    console.error('Erro:', error);
  }
}

function renderSummary(summary) {
  document.getElementById('summary').innerHTML = `<strong>Distância Total:</strong> ${summary.total_distance_km} km | <strong>Ganho Acumulado:</strong> ${summary.total_elevation_gain_m} m | <strong>Subidas:</strong> ${summary.climb_count}`;
}

let map, polyline, climbLayers = [];
function renderMap(points, climbs) {
  if (!map) {
    map = L.map('map');
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(map);
  }
  climbLayers.forEach(l => map.removeLayer(l));
  climbLayers = [];
  if (polyline) map.removeLayer(polyline);
  const latlngs = points.map(p => [p.lat, p.lon]);
  polyline = L.polyline(latlngs, { color: '#555', weight: 3 }).addTo(map);
  map.fitBounds(polyline.getBounds());
  climbs.forEach((c, idx) => {
    const seg = points.slice(c.start_index, c.end_index + 1).map(p => [p.lat, p.lon]);
    const color = catColor(c.category);
    const layer = L.polyline(seg, { color, weight: 6, opacity:0.7 });
    layer.addTo(map).bindPopup(`Subida #${idx+1} Cat ${c.category}<br>Dist: ${(c.distance_m/1000).toFixed(2)} km<br>Ganho: ${c.elevation_gain_m} m<br>Grad: ${c.avg_gradient_pct}%`);
    climbLayers.push(layer);
  });
}

function catColor(cat){
  // Paleta baseada em rampa (gradiente médio) e categoria oficial
  // HC (>8% & >15km) preto; 1 (violeta), 2 (vermelho), 3 (laranja), 4 (amarelo)
  // Geral - longa (>3km fora das faixas) azul médio, Geral curta azul claro
  switch(cat){
    case 'HC': return '#000000';
    case '1': return '#7b3294';
    case '2': return '#d73027';
    case '3': return '#fc8d59';
    case '4': return '#ffd92f';
    case 'Geral - longa': return '#4fa3ff';
    case 'Geral': return '#b3e5fc';
    default: return '#888';
  }
}

let altChart;
function renderChart(series, climbs) {
  const ctx = document.getElementById('altChart').getContext('2d');
  const labels = series.map(s => (s.d_m/1000).toFixed(2));
  const elev = series.map(s => s.elev_m);
  
  // Plugin único que desenha todas as subidas e destaca a selecionada
  const climbsOverlayPlugin = {
    id: 'climbsOverlay',
    afterDatasetsDraw(chart){
      const {ctx, chartArea:{top,bottom}, scales:{x}} = chart;
      climbs.forEach((c, idx) => {
        const startKm = series[c.start_index].d_m/1000;
        const endKm = series[c.end_index].d_m/1000;
        const startX = x.getPixelForValue(startKm.toFixed(2));
        const endX = x.getPixelForValue(endKm.toFixed(2));
        ctx.save();
        // Base overlay leve
        let baseColor = catColor(c.category)+'22';
        ctx.fillStyle = baseColor;
        ctx.fillRect(startX, top, endX - startX, bottom - top);
        // Destaque se selecionado
        if (selectedClimbIdx === idx) {
          ctx.fillStyle = catColor(c.category)+'55';
          ctx.fillRect(startX, top, endX - startX, bottom - top);
          ctx.strokeStyle = catColor(c.category);
          ctx.lineWidth = 2;
          ctx.strokeRect(startX, top, endX - startX, bottom - top);
        }
        ctx.restore();
      });
    }
  };
  
  if (altChart) altChart.destroy();
  altChart = new Chart(ctx, {
    type: 'line',
    data: { 
      labels, 
      datasets: [{ 
        label: 'Altimetria (m)', 
        data: elev, 
        borderColor: '#2196F3',
        backgroundColor: 'rgba(33, 150, 243, 0.1)',
        fill: true,
        tension: 0.3, 
        pointRadius: 0,
        borderWidth: 2
      }] 
    },
    options: { 
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode:'index', intersect:false }, 
      scales: { 
        x: { 
          title: {text:'Distância (km)', display:true, font: {size: 12, weight: 'bold'}},
          grid: {color: 'rgba(0,0,0,0.05)'},
          ticks: {maxTicksLimit: 20}
        }, 
        y: { 
          title: {text:'Elevação (m)', display:true, font: {size: 12, weight: 'bold'}},
          grid: {color: 'rgba(0,0,0,0.05)'},
          beginAtZero: false
        } 
      },
      plugins: {
        legend: {display: false},
        tooltip: {
          backgroundColor: 'rgba(0,0,0,0.8)',
          padding: 10,
          titleFont: {size: 13},
          bodyFont: {size: 12},
          callbacks: {
            title: (items) => `Distância: ${items[0].label} km`,
            label: (item) => `Elevação: ${item.parsed.y.toFixed(1)} m`
          }
        }
      }
    },
    plugins: [climbsOverlayPlugin]
  });
}

function renderClimbs(climbs){
  const tbody = document.querySelector('#climbsTable tbody');
  tbody.innerHTML = '';
  climbs.forEach((c,i)=>{
    const tr = document.createElement('tr');
    tr.dataset.originalIndex = i; // Store original index
    tr.innerHTML = `<td>${i+1}</td><td>${c.km_start}</td><td>${c.km_end}</td><td>${(c.distance_m/1000).toFixed(2)}</td><td>${c.elevation_gain_m}</td><td>${c.avg_gradient_pct}</td><td>${badge(c.category)}</td>`;
    tr.addEventListener('mouseenter', ()=> highlightClimb(i));
    tr.addEventListener('mouseleave', ()=> clearHighlight());
    tr.addEventListener('click', ()=> selectClimb(i));
    tbody.appendChild(tr);
  });
  
  // Add sort listeners to headers
  document.querySelectorAll('#climbsTable th.sortable').forEach(th => {
    th.addEventListener('click', () => sortTable(th.dataset.sort));
  });
}

function badge(cat){
  const clsMap = {
    'HC':'hc',
    '1':'cat1',
    '2':'cat2',
    '3':'cat3',
    '4':'cat4',
    'Geral':'geral',
    'Geral - longa':'geral-longa'
  };
  const cls = clsMap[cat] || 'geral';
  return `<span class="badge ${cls}">${cat}</span>`;
}

function highlightClimb(idx){
  if(!climbLayers[idx]) return;
  climbLayers[idx].setStyle({opacity: 1, weight:8});
}
function clearHighlight(){
  climbLayers.forEach(l=> l.setStyle({opacity:0.7, weight:6}));
}

function selectClimb(idx){
  selectedClimbIdx = idx;
  // Atualizar estilo das linhas
  document.querySelectorAll('#climbsTable tbody tr').forEach((tr,i)=>{
    if (i === idx) tr.classList.add('selected'); else tr.classList.remove('selected');
  });
  clearHighlight();
  highlightClimb(idx);
  if (climbLayers[idx]) {
    climbLayers[idx].bringToFront();
    climbLayers[idx].openPopup();
    map.fitBounds(climbLayers[idx].getBounds(), {padding:[30,30]});
  }
  if (altChart) altChart.update();
}

document.getElementById('analyzeBtn').addEventListener('click', analyze);

function sortTable(column) {
  const tbody = document.querySelector('#climbsTable tbody');
  const rows = Array.from(tbody.querySelectorAll('tr'));
  
  // Toggle sort direction
  if (currentSort.column === column) {
    currentSort.direction = currentSort.direction === 'asc' ? 'desc' : 'asc';
  } else {
    currentSort.column = column;
    currentSort.direction = 'asc';
  }
  
  // Update header indicators
  document.querySelectorAll('#climbsTable th.sortable').forEach(th => {
    th.classList.remove('asc', 'desc');
    if (th.dataset.sort === column) {
      th.classList.add(currentSort.direction);
    }
  });
  
  // Sort rows
  rows.sort((a, b) => {
    let aVal, bVal;
    const aIndex = parseInt(a.dataset.originalIndex);
    const bIndex = parseInt(b.dataset.originalIndex);
    const aClimb = climbsGlobal[aIndex];
    const bClimb = climbsGlobal[bIndex];
    
    switch(column) {
      case 'km_start':
        aVal = parseFloat(aClimb.km_start);
        bVal = parseFloat(bClimb.km_start);
        break;
      case 'km_end':
        aVal = parseFloat(aClimb.km_end);
        bVal = parseFloat(bClimb.km_end);
        break;
      case 'distance':
        aVal = aClimb.distance_m;
        bVal = bClimb.distance_m;
        break;
      case 'gain':
        aVal = aClimb.elevation_gain_m;
        bVal = bClimb.elevation_gain_m;
        break;
      case 'gradient':
        aVal = parseFloat(aClimb.avg_gradient_pct);
        bVal = parseFloat(bClimb.avg_gradient_pct);
        break;
      case 'category':
        const catOrder = {'HC': 0, '1': 1, '2': 2, '3': 3, '4': 4, 'Geral - longa': 5, 'Geral': 6};
        aVal = catOrder[aClimb.category] ?? 999;
        bVal = catOrder[bClimb.category] ?? 999;
        break;
      default:
        return 0;
    }
    
    const comparison = aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
    return currentSort.direction === 'asc' ? comparison : -comparison;
  });
  
  // Re-append rows in sorted order
  rows.forEach(row => tbody.appendChild(row));
}
