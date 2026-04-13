const tooltip = document.getElementById('tooltip');

function showTip(html, event) {
  tooltip.innerHTML = html;
  tooltip.style.opacity = 1;
  moveTip(event);
}

function moveTip(event) {
  tooltip.style.left = (event.pageX + 14) + 'px';
  tooltip.style.top = (event.pageY - 28) + 'px';
}

function hideTip() {
  tooltip.style.opacity = 0;
}

function clearContainer(selector) {
  d3.select(selector).selectAll('*').remove();
}

function isSubstantiatedDisposition(value) {
  return (value || '').startsWith('Substantiated');
}

function parseRow(d) {
  return {
    year_received: +d.year_received,
    board_disposition: (d.board_disposition || '').trim()
  };
}

function buildRawDispositionCounts(rows) {
  return Array.from(
    d3.rollup(
      rows.filter(d => d.board_disposition),
      values => values.length,
      d => d.board_disposition
    ),
    ([label, count]) => ({
      label,
      count,
      isSubstantiated: isSubstantiatedDisposition(label)
    })
  ).sort((a, b) => b.count - a.count);
}

function buildYearlyStats(rows) {
  const validRows = rows.filter(
    d => Number.isFinite(d.year_received) && d.year_received >= 1985 && d.year_received <= 2019
  );

  return Array.from(
    d3.rollup(
      validRows,
      values => {
        const total = values.length;
        const substantiated = values.filter(v => isSubstantiatedDisposition(v.board_disposition)).length;
        return {
          total,
          substantiated,
          pct: total ? (substantiated / total) * 100 : 0
        };
      },
      d => d.year_received
    ),
    ([year, stats]) => ({
      year: +year,
      total: stats.total,
      substantiated: stats.substantiated,
      pct: stats.pct
    })
  ).sort((a, b) => a.year - b.year);
}

function renderWhiteHatDispositionChart(data, totalAllegations) {
  clearContainer('#wh-disposition-chart');

  const sorted = [...data];
  const margin = { top: 8, right: 110, bottom: 36, left: 270 };
  const width = Math.max(300, Math.min(780, document.body.clientWidth - 40) - margin.left - margin.right);
  const height = Math.max(340, sorted.length * 38);

  const svg = d3.select('#wh-disposition-chart')
    .append('svg')
    .attr('width', width + margin.left + margin.right)
    .attr('height', height + margin.top + margin.bottom)
    .append('g')
    .attr('transform', `translate(${margin.left},${margin.top})`);

  const x = d3.scaleLinear()
    .domain([0, d3.max(sorted, d => d.count)]).nice()
    .range([0, width]);

  const y = d3.scaleBand()
    .domain(sorted.map(d => d.label))
    .range([0, height])
    .padding(0.18);

  svg.append('g')
    .attr('class', 'grid')
    .call(d3.axisBottom(x).tickSize(height).tickFormat('').ticks(6))
    .call(g => g.select('.domain').remove())
    .call(g => g.selectAll('line')
      .attr('stroke', '#e8e2d6')
      .attr('stroke-dasharray', '3,3'));

  svg.selectAll('rect')
    .data(sorted)
    .join('rect')
    .attr('x', 0)
    .attr('y', d => y(d.label))
    .attr('width', 0)
    .attr('height', y.bandwidth())
    .attr('fill', d => d.isSubstantiated ? '#1a5c3a' : '#6b8f71')
    .attr('opacity', d => d.isSubstantiated ? 0.95 : 0.6)
    .on('mousemove', (e, d) => {
      showTip(
        `${d.label}: ${d.count.toLocaleString()} (${(d.count / totalAllegations * 100).toFixed(1)}%)`,
        e
      );
    })
    .on('mouseleave', hideTip)
    .transition()
    .duration(850)
    .delay((d, i) => i * 60)
    .attr('width', d => x(d.count));

  svg.selectAll('.count-label')
    .data(sorted)
    .join('text')
    .attr('class', 'count-label')
    .attr('x', d => x(d.count) + 8)
    .attr('y', d => y(d.label) + y.bandwidth() / 2 + 4)
    .text(d => `${d.count.toLocaleString()} (${(d.count / totalAllegations * 100).toFixed(1)}%)`)
    .attr('font-size', '10px')
    .attr('fill', '#555')
    .attr('opacity', 0)
    .transition()
    .delay((d, i) => i * 60 + 500)
    .duration(250)
    .attr('opacity', 1);

  svg.append('g')
    .call(d3.axisLeft(y).tickSize(0))
    .call(g => g.select('.domain').remove())
    .call(g => g.selectAll('text')
      .attr('font-size', '10.5px')
      .attr('fill', '#333'));

  svg.append('g')
    .attr('transform', `translate(0,${height})`)
    .call(d3.axisBottom(x).ticks(6).tickFormat(d3.format(',d')))
    .call(g => g.select('.domain').attr('stroke', '#ccc'))
    .call(g => g.selectAll('text').attr('font-size', '10px'));

  svg.append('text')
    .attr('x', width / 2)
    .attr('y', height + 30)
    .attr('text-anchor', 'middle')
    .attr('font-size', '10px')
    .attr('fill', '#777')
    .text('Number of allegations');
}

function renderWhiteHatRateChart(yearlyData) {
  clearContainer('#wh-rate-chart');

  const margin = { top: 12, right: 28, bottom: 42, left: 58 };
  const width = Math.max(300, Math.min(780, document.body.clientWidth - 40) - margin.left - margin.right);
  const height = 250;

  const svg = d3.select('#wh-rate-chart')
    .append('svg')
    .attr('width', width + margin.left + margin.right)
    .attr('height', height + margin.top + margin.bottom)
    .append('g')
    .attr('transform', `translate(${margin.left},${margin.top})`);

  const x = d3.scaleLinear()
    .domain(d3.extent(yearlyData, d => d.year))
    .range([0, width]);

  const y = d3.scaleLinear()
    .domain([0, Math.max(40, d3.max(yearlyData, d => d.pct) + 3)])
    .nice()
    .range([height, 0]);

  const area = d3.area()
    .x(d => x(d.year))
    .y0(height)
    .y1(d => y(d.pct))
    .curve(d3.curveMonotoneX);

  const line = d3.line()
    .x(d => x(d.year))
    .y(d => y(d.pct))
    .curve(d3.curveMonotoneX);

  svg.append('g')
    .call(d3.axisLeft(y).tickSize(-width).tickFormat(d => `${d}%`).ticks(6))
    .call(g => g.select('.domain').remove())
    .call(g => g.selectAll('line')
      .attr('stroke', '#e8e2d6')
      .attr('stroke-dasharray', '3,3'))
    .call(g => g.selectAll('text').attr('font-size', '10px'));

  svg.append('path')
    .datum(yearlyData)
    .attr('fill', '#d4ece0')
    .attr('d', area);

  svg.append('path')
    .datum(yearlyData)
    .attr('fill', 'none')
    .attr('stroke', '#1a5c3a')
    .attr('stroke-width', 2.6)
    .attr('d', line);

  svg.selectAll('circle')
    .data(yearlyData)
    .join('circle')
    .attr('cx', d => x(d.year))
    .attr('cy', d => y(d.pct))
    .attr('r', 2.8)
    .attr('fill', '#1a5c3a')
    .on('mousemove', (e, d) => {
      showTip(
        `${d.year}: ${d.pct.toFixed(1)}% substantiated (${d.substantiated.toLocaleString()} of ${d.total.toLocaleString()})`,
        e
      );
    })
    .on('mouseleave', hideTip);

  svg.append('g')
    .attr('transform', `translate(0,${height})`)
    .call(d3.axisBottom(x).tickFormat(d3.format('d')).ticks(8))
    .call(g => g.select('.domain').attr('stroke', '#ccc'))
    .call(g => g.selectAll('text').attr('font-size', '10px'));

  const peak = yearlyData.reduce((a, b) => (b.pct > a.pct ? b : a));
  svg.append('text')
    .attr('x', x(peak.year))
    .attr('y', y(peak.pct) - 12)
    .attr('text-anchor', peak.year > 2012 ? 'end' : 'start')
    .attr('font-size', '9.5px')
    .attr('fill', '#1a5c3a')
    .text(`Peak: ${peak.year} (${peak.pct.toFixed(1)}%)`);

  svg.append('text')
    .attr('transform', 'rotate(-90)')
    .attr('x', -height / 2)
    .attr('y', -42)
    .attr('text-anchor', 'middle')
    .attr('font-size', '10px')
    .attr('fill', '#777')
    .text('Substantiated share of yearly allegations');
}

function renderBlackHatCountChart(yearlyData) {
  clearContainer('#bh-count-chart');

  const selected = yearlyData.filter(d => d.year >= 2010 && d.year <= 2015);
  const start = selected[0];
  const end = selected[selected.length - 1];
  const ratio = start && end && start.substantiated ? (end.substantiated / start.substantiated) : 1;

  const margin = { top: 12, right: 28, bottom: 42, left: 58 };
  const width = Math.max(300, Math.min(780, document.body.clientWidth - 40) - margin.left - margin.right);
  const height = 250;

  const svg = d3.select('#bh-count-chart')
    .append('svg')
    .attr('width', width + margin.left + margin.right)
    .attr('height', height + margin.top + margin.bottom)
    .append('g')
    .attr('transform', `translate(${margin.left},${margin.top})`);

  const x = d3.scaleLinear()
    .domain([2010, 2015])
    .range([0, width]);

  const yMin = Math.max(0, d3.min(selected, d => d.substantiated) - 40);
  const yMax = d3.max(selected, d => d.substantiated) + 30;

  const y = d3.scaleLinear()
    .domain([yMin, yMax])
    .range([height, 0]);

  const area = d3.area()
    .x(d => x(d.year))
    .y0(height)
    .y1(d => y(d.substantiated))
    .curve(d3.curveCatmullRom.alpha(0.5));

  const line = d3.line()
    .x(d => x(d.year))
    .y(d => y(d.substantiated))
    .curve(d3.curveCatmullRom.alpha(0.5));

  svg.append('g')
    .call(d3.axisLeft(y).ticks(6))
    .call(g => g.select('.domain').remove())
    .call(g => g.selectAll('text').attr('font-size', '10px'));

  svg.append('path')
    .datum(selected)
    .attr('fill', '#f5dada')
    .attr('d', area);

  svg.append('path')
    .datum(selected)
    .attr('fill', 'none')
    .attr('stroke', '#8b1a1a')
    .attr('stroke-width', 2.8)
    .attr('d', line);

  svg.selectAll('circle')
    .data(selected)
    .join('circle')
    .attr('cx', d => x(d.year))
    .attr('cy', d => y(d.substantiated))
    .attr('r', 4)
    .attr('fill', '#8b1a1a')
    .on('mousemove', (e, d) => {
      showTip(
        `${d.year}: ${d.substantiated.toLocaleString()} substantiated allegations`,
        e
      );
    })
    .on('mouseleave', hideTip);

  svg.append('g')
    .attr('transform', `translate(0,${height})`)
    .call(d3.axisBottom(x).tickFormat(d3.format('d')).ticks(6))
    .call(g => g.select('.domain').attr('stroke', '#ccc'))
    .call(g => g.selectAll('text').attr('font-size', '10px'));

  svg.append('text')
    .attr('transform', 'rotate(-90)')
    .attr('x', -height / 2)
    .attr('y', -42)
    .attr('text-anchor', 'middle')
    .attr('font-size', '10px')
    .attr('fill', '#777')
    .text('Substantiated allegations');

  svg.append('text')
    .attr('x', x(2015))
    .attr('y', y(end.substantiated) - 14)
    .attr('text-anchor', 'end')
    .attr('font-size', '9.5px')
    .attr('fill', '#8b1a1a')
    .text(`↑ ${ratio.toFixed(1)}× higher than 2010`);
}

function renderBlackHatDonut(substantiatedPct) {
  clearContainer('#bh-donut-chart');

  const substantiated = +substantiatedPct.toFixed(1);
  const other = +(100 - substantiated).toFixed(1);

  const data = [
    { label: 'Substantiated', value: substantiated, color: '#2d9e4e' },
    { label: 'All Other Outcomes', value: other, color: '#d9d3c8' }
  ];

  const w = 340;
  const h = 270;
  const radius = 100;

  const svg = d3.select('#bh-donut-chart')
    .append('svg')
    .attr('width', w)
    .attr('height', h)
    .append('g')
    .attr('transform', `translate(${w / 2 - 40},${h / 2})`);

  const pie = d3.pie().value(d => d.value).sort(null);
  const arc = d3.arc().innerRadius(60).outerRadius(radius);

  svg.selectAll('path')
    .data(pie(data))
    .join('path')
    .attr('fill', d => d.data.color)
    .attr('stroke', '#fff')
    .attr('stroke-width', 2)
    .on('mousemove', (e, d) => showTip(`${d.data.label}: ${d.data.value}%`, e))
    .on('mouseleave', hideTip)
    .transition()
    .duration(900)
    .attrTween('d', function(d) {
      const i = d3.interpolate({ startAngle: 0, endAngle: 0 }, d);
      return t => arc(i(t));
    });

  svg.append('text')
    .attr('text-anchor', 'middle')
    .attr('y', -8)
    .attr('font-size', '24px')
    .attr('font-weight', '500')
    .attr('fill', '#2d9e4e')
    .text(`${substantiated.toFixed(1)}%`);

  svg.append('text')
    .attr('text-anchor', 'middle')
    .attr('y', 13)
    .attr('font-size', '9px')
    .attr('fill', '#888')
    .text('SUBSTANTIATED');

  const legend = svg.append('g')
    .attr('transform', `translate(${radius + 22}, -16)`);

  data.forEach((d, i) => {
    const row = legend.append('g')
      .attr('transform', `translate(0, ${i * 30})`);

    row.append('rect')
      .attr('width', 12)
      .attr('height', 12)
      .attr('fill', d.color);

    row.append('text')
      .attr('x', 18)
      .attr('y', 10)
      .attr('font-size', '10px')
      .attr('fill', '#444')
      .text(d.label);

    row.append('text')
      .attr('x', 18)
      .attr('y', 22)
      .attr('font-size', '9px')
      .attr('fill', '#888')
      .text(`${d.value}%`);
  });
}

d3.csv('data/allegations.csv', parseRow).then(rows => {
  const cleanedRows = rows.filter(d => d.board_disposition);
  const totalAllegations = cleanedRows.length;
  const rawDispositions = buildRawDispositionCounts(cleanedRows);
  const yearlyData = buildYearlyStats(cleanedRows);
  const substantiatedCount = cleanedRows.filter(d => isSubstantiatedDisposition(d.board_disposition)).length;
  const substantiatedPct = totalAllegations ? (substantiatedCount / totalAllegations) * 100 : 0;

  renderWhiteHatDispositionChart(rawDispositions, totalAllegations);
  renderWhiteHatRateChart(yearlyData);
  renderBlackHatCountChart(yearlyData);
  renderBlackHatDonut(substantiatedPct);
}).catch(error => {
  console.error('Error loading allegations.csv:', error);
});