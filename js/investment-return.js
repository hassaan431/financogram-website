(() => {
    const calculator = document.querySelector('.investment-page');
    if (!calculator || calculator.dataset.ready) return;
    calculator.dataset.ready = 'true';

    const find = selector => calculator.querySelector(selector);
    const yearsInput = find('#years');
    const ticks = find('#ticks');
    const chart = find('#investment-chart');
    const table = find('.investment-table');
    const tableBody = table.querySelector('tbody');
    const metricLabels = [...table.querySelectorAll('thead th:not(:first-child)')].map(heading => heading.textContent);
    const benchmarkLegend = find('#inflation-legend');
    const allocationStatus = find('#total-split');
    const mixToggle = find('#show-mix');
    const money = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
    const decimals = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
    const formatMoney = value => (value < 0 ? '-Rs. ' : 'Rs. ') + money.format(Math.abs(value));
    const formatPercent = value => decimals.format(value) + '%';
    const formatShort = value => {
        if (value >= 1e11) return value.toExponential(2);
        if (value >= 1e7) return decimals.format(value / 1e7) + ' Cr';
        if (value >= 1e5) return decimals.format(value / 1e5) + ' Lac';
        return money.format(value);
    };
    const minReturn = -50;
    const maxReturn = 100;

    const assets = [
        { id: 'cash', name: 'Cash', rate: 0, color: '#a8b3b8', allocation: 10 },
        { id: 'bank', name: 'Bank', rate: 7, color: '#52b7ab', allocation: 20 },
        { id: 'cf', name: 'Cash Fund', rate: 10, color: '#7ca4d0' },
        { id: 'stk', name: 'Stocks', rate: 15, color: '#e78670', allocation: 40 },
        { id: 'gld', name: 'Gold', rate: 16, color: '#e9c46a', allocation: 30 },
        { id: 'prp', name: 'Property*', rate: 12, color: '#f4a261' },
        { id: 'c1', name: 'Custom 1', rate: 14, color: '#b1a0dc', custom: true },
        { id: 'c2', name: 'Custom 2', rate: 8, color: '#a1c88f', custom: true },
        { id: 'inf', name: 'Inflation', rate: 10, benchmark: true },
    ];

    // Only preset data enters the input markup. Edited names are rendered as text.
    const assetInputs = find('#investment-assets');
    assetInputs.innerHTML = assets.map(asset => {
        const { id, name, rate, color, allocation, custom, benchmark } = asset;
        const swatch = benchmark ? '' : `<span class="investment-dot" style="--asset-color: ${color}" aria-hidden="true"></span>`;
        return `<div class="investment-asset" data-asset="${id}">
            <label class="investment-choice${custom ? '' : ' investment-choice-wide'}">
                <input type="checkbox" id="include-${id}" aria-label="Include ${name}" ${allocation || benchmark ? 'checked' : ''}>
                <span class="investment-checkmark" aria-hidden="true"></span>
                ${custom ? '' : `<span class="investment-asset-name">${swatch}<span>${name}</span></span>`}
            </label>
            ${custom ? `<div class="investment-asset-name investment-input">
                ${swatch}<input type="text" id="name-${id}" value="${name}" maxlength="16" aria-label="${name} name">
            </div>` : ''}
            <div class="investment-input">
                <input type="number" id="rate-${id}" class="has-suffix" value="${rate}" min="${minReturn}" max="${maxReturn}" step="any" inputmode="decimal" aria-label="${name} annual rate">
                <span class="suffix" aria-hidden="true">%</span>
            </div>
            ${benchmark ? '<span aria-hidden="true">–</span>' : `<div class="investment-input">
                <input type="number" id="allocation-${id}" class="has-suffix" value="${allocation ?? 0}" min="0" max="100" step="0.01" inputmode="decimal" aria-label="${name} portfolio split">
                <span class="suffix" aria-hidden="true">%</span>
            </div>`}
        </div>`;
    }).join('');

    ticks.innerHTML = [1, 5, 10, 15, 20, 25, 30].map(years =>
        `<button type="button" data-years="${years}" aria-label="${years} ${years === 1 ? 'year' : 'years'}">${years}</button>`
    ).join('');
    ticks.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        yearsInput.value = button.dataset.years;
        render();
    });

    function readNumber(input) {
        const value = input.valueAsNumber;
        const min = input.min === '' ? -Infinity : Number(input.min);
        const max = input.max === '' ? Infinity : Number(input.max);
        return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : 0;
    }

    function readAllocation(input) {
        return Math.round(readNumber(input) * 100);
    }

    function readAssets() {
        return assets.flatMap(asset => {
            const row = find(`[data-asset="${asset.id}"]`);
            const [selected, ...fields] = row.querySelectorAll('input');
            fields.forEach(field => { field.disabled = !selected.checked; });
            if (!selected.checked) return [];
            const name = row.querySelector('input[type="text"]')?.value.trim() || asset.name;
            return [{
                ...asset,
                name,
                rate: readNumber(row.querySelector(`#rate-${asset.id}`)),
                allocation: asset.benchmark ? 0 : readAllocation(row.querySelector(`#allocation-${asset.id}`)),
            }];
        });
    }

    function futureValue(lumpSum, contributions, annualRate) {
        const monthlyGrowth = Math.pow(1 + annualRate / 100, 1 / 12);
        let balance = lumpSum;
        for (const contribution of contributions) {
            for (let month = 0; month < 12; month++) {
                balance = (balance + contribution) * monthlyGrowth;
            }
        }
        return balance;
    }

    function equivalentRate(project, target) {
        let low = minReturn;
        let high = maxReturn;
        for (let pass = 0; pass < 40; pass++) {
            const mid = (low + high) / 2;
            if (project(mid) < target) low = mid;
            else high = mid;
        }
        return (low + high) / 2;
    }

    function drawChart(entries, benchmark) {
        const scale = Math.max(1, benchmark?.value ?? 0, ...entries.map(entry => entry.value));
        chart.toggleAttribute('data-benchmark', Boolean(benchmark));
        chart.style.setProperty('--benchmark-size', (benchmark?.value ?? 0) / scale * 100 + '%');
        chart.replaceChildren(...entries.map(entry => {
            const bar = document.createElement('div');
            bar.className = 'investment-bar';
            bar.innerHTML = `<span class="investment-bar-name"></span>
                <div class="investment-bar-track"><div class="investment-bar-fill"></div></div>
                <span class="investment-bar-value"></span>`;
            bar.querySelector('.investment-bar-name').textContent = entry.name;
            bar.querySelector('.investment-bar-value').textContent = formatShort(entry.value);
            const fill = bar.querySelector('.investment-bar-fill');
            fill.style.setProperty('--asset-size', entry.value / scale * 100 + '%');
            if (entry.color) fill.style.setProperty('--asset-color', entry.color);
            return bar;
        }));
    }

    function drawTable(entries, invested) {
        tableBody.replaceChildren(...entries.map(entry => {
            const row = document.createElement('tr');
            row.setAttribute('role', 'row');
            if (entry.mix) row.className = 'investment-mix';
            if (entry.benchmark) row.className = 'investment-benchmark';

            const profit = entry.value - invested;
            const totalReturn = invested > 0 ? profit / invested * 100 : 0;
            const values = [
                (entry.mix ? 'about ' : '') + formatPercent(entry.rate),
                formatMoney(entry.value),
                formatMoney(profit),
                formatPercent(totalReturn),
            ];
            const name = document.createElement('th');
            name.scope = 'row';
            name.setAttribute('role', 'rowheader');
            const swatch = document.createElement('span');
            swatch.className = 'investment-dot';
            swatch.setAttribute('aria-hidden', 'true');
            if (entry.color) swatch.style.setProperty('--asset-color', entry.color);
            name.append(swatch, entry.name);
            row.append(name);
            values.forEach((value, index) => {
                const cell = row.insertCell();
                cell.setAttribute('role', 'cell');
                const label = document.createElement('span');
                label.className = 'investment-metric-label';
                label.setAttribute('aria-hidden', 'true');
                label.textContent = metricLabels[index];
                cell.append(label, value);
                if (index >= 2 && profit < 0) cell.className = 'investment-loss';
            });
            return row;
        }));
    }

    function render() {
        const lumpSum = readNumber(find('#amt'));
        const monthly = readNumber(find('#sip'));
        const stepUp = readNumber(find('#step-up'));
        const years = yearsInput.valueAsNumber;
        const period = years + (years === 1 ? ' year' : ' years');
        const contributions = Array.from({ length: years }, (_, year) => monthly * (1 + stepUp / 100) ** year);
        const invested = lumpSum + 12 * contributions.reduce((sum, value) => sum + value, 0);
        const project = rate => rate === 0 ? invested : futureValue(lumpSum, contributions, rate);
        const selected = readAssets();
        const entries = selected.filter(asset => !asset.benchmark)
            .map(asset => ({ ...asset, value: project(asset.rate) }))
            .sort((first, second) => first.rate - second.rate);
        const inflation = selected.find(asset => asset.benchmark);
        const benchmark = inflation && { ...inflation, name: 'Inflation (benchmark)', value: project(inflation.rate) };

        const allocation = entries.reduce((sum, entry) => sum + entry.allocation, 0) / 100;
        const validAllocation = allocation === 100;
        allocationStatus.toggleAttribute('data-invalid', !validAllocation);
        let splitMessage = 'Choose an asset above';
        if (entries.length) {
            splitMessage = 'Total split ' + formatPercent(allocation);
            if (!validAllocation) {
                splitMessage += ' · ' + (allocation > 100 ? 'Reduce ' : 'Add ')
                    + formatPercent(Math.abs(100 - allocation)) + ' to reach 100%';
            }
        }
        if (allocationStatus.textContent !== splitMessage) allocationStatus.textContent = splitMessage;

        let mix;
        if (mixToggle.checked && validAllocation) {
            const value = entries.reduce((sum, entry) => sum + entry.value * (entry.allocation / 10000), 0);
            mix = { name: 'Mix', value, rate: invested > 0 ? equivalentRate(project, value) : 0, mix: true };
            entries.push(mix);
        }

        find('#years-value').textContent = period;
        find('#investment-result-title').textContent = 'Value after ' + period;
        find('#investment-summary').textContent = monthly > 0
            ? formatMoney(lumpSum) + ' upfront plus ' + formatMoney(monthly) + ' monthly'
                + (stepUp > 0 ? ', rising ' + formatPercent(stepUp) + ' yearly.' : '.')
            : formatMoney(lumpSum) + ' invested upfront.';
        find('#investment-total').textContent = formatMoney(invested);
        find('#mix-stat').hidden = !mix;
        find('#mix-value').textContent = mix ? formatMoney(mix.value) : '';
        find('#property-note').hidden = !selected.some(asset => asset.id === 'prp');
        for (const tick of ticks.querySelectorAll('button')) {
            tick.setAttribute('aria-pressed', String(Number(tick.dataset.years) === years));
        }

        const hasComparison = entries.length > 0;
        chart.hidden = table.hidden = !hasComparison;
        find('.investment-empty').hidden = hasComparison;
        benchmarkLegend.hidden = !benchmark || !hasComparison;
        if (benchmark) {
            benchmarkLegend.textContent = 'Inflation at ' + formatPercent(benchmark.rate)
                + ' a year: ' + formatMoney(benchmark.value) + ' to preserve buying power.';
        }
        drawChart(entries, benchmark);
        drawTable(hasComparison && benchmark ? [...entries, benchmark] : entries, invested);
        find('#results').hidden = false;
    }

    calculator.addEventListener('input', render);
    calculator.addEventListener('change', event => {
        const input = event.target;
        if (input.type !== 'number' || !Number.isFinite(input.valueAsNumber)) return;
        const value = input.id.startsWith('allocation-') ? readAllocation(input) / 100 : readNumber(input);
        if (input.valueAsNumber === value) return;
        input.value = value;
        render();
    });
    render();
})();
