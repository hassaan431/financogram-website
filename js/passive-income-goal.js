(() => {
    const calculator = document.querySelector('.passive-income');
    if (!calculator || calculator.dataset.ready) return;
    calculator.dataset.ready = 'true';

    const get = id => calculator.querySelector('#' + id);
    const write = (id, text) => { get(id).textContent = text; };
    const read = id => Math.max(0, get(id).valueAsNumber || 0);
    const unavailable = '—';

    function formatMoney(amount) {
        if (!Number.isFinite(amount)) return unavailable;
        if (amount >= 1e7) return 'Rs ' + (amount / 1e7).toFixed(2) + ' Crore';
        if (amount >= 1e5) return 'Rs ' + (amount / 1e5).toFixed(2) + ' Lakh';
        return 'Rs ' + Math.round(amount).toLocaleString('en-PK');
    }

    function projectUnitContributions(years, monthlyRate, stepUp) {
        // Start with Rs 1 per month, then scale the schedule to the corpus.
        let monthly = 1;
        let invested = 0;
        let balance = 0;
        let fixedBalance = 0;
        const rows = [];

        for (let year = 1; year <= years; year++) {
            for (let month = 0; month < 12; month++) {
                balance = balance * (1 + monthlyRate) + monthly;
                fixedBalance = fixedBalance * (1 + monthlyRate) + 1;
            }
            invested += monthly * 12;
            rows.push({ year, monthly, invested, balance });
            monthly *= 1 + stepUp;
        }
        return { rows, fixedBalance };
    }

    function render() {
        const income = read('inc');
        const yieldRate = read('yld');
        const years = read('yrs');
        const isToday = get('mode').value === 'today';
        const inflationFactor = (1 + read('inf') / 100) ** years;
        const goal = isToday ? income * inflationFactor : income;
        const corpus = yieldRate > 0 ? goal * 12 / (yieldRate / 100) : NaN;
        const { rows, fixedBalance } = projectUnitContributions(years, read('ret') / 1200, read('step') / 100);
        const finalYear = rows[rows.length - 1];
        const available = [corpus, fixedBalance, finalYear.balance, finalYear.invested].every(Number.isFinite);
        const fixedSIP = available ? corpus / fixedBalance : NaN;
        const startingSIP = available ? corpus / finalYear.balance : NaN;

        write('yrs-out', years + (years === 1 ? ' year' : ' years'));
        write('corpus-label', 'Corpus needed in year ' + years);
        write('corpus', available ? formatMoney(corpus) : unavailable);
        write('corpus-mode', isToday ? 'Income goal entered in today’s rupees' : 'Income goal entered in future rupees');
        let detail = 'To earn ' + formatMoney(goal) + ' a month at ' + yieldRate + '% a year.';
        if (yieldRate === 0) detail = 'Enter a yearly return above 0% to calculate the required corpus.';
        else if (!available) detail = 'These inputs produce a projection outside the calculator’s range.';
        write('corpus-detail', detail);
        write('flat', formatMoney(fixedSIP));
        write('flat-total', available ? 'Total invested ' + formatMoney(fixedSIP * years * 12) : unavailable);
        write('stepSip', formatMoney(startingSIP));
        write('step-total', available ? 'Total invested ' + formatMoney(startingSIP * finalYear.invested) : unavailable);
        write('realInc', formatMoney(isToday ? income : income / inflationFactor));
        write('realCorpus', available ? formatMoney(corpus / inflationFactor) : unavailable);
        write('lastSip', formatMoney(startingSIP * finalYear.monthly));

        get('yearly-plan').hidden = !available;
        get('rows').innerHTML = available ? rows.map(row => `
            <tr>
                <th scope="row">${row.year}</th>
                <td>${formatMoney(startingSIP * row.monthly)}</td>
                <td>${formatMoney(startingSIP * row.invested)}</td>
                <td>${formatMoney(startingSIP * row.balance)}</td>
            </tr>
        `).join('') : '';
        get('results').hidden = false;
    }

    calculator.addEventListener('input', event => {
        if (event.target.matches('input, select')) render();
    });
    render();
})();
