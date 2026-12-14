(() => {
  const root = document.getElementById('min-lund');
  if (!root) return;
  const field = name => root.querySelector('#grove-' + name);
  const number = new Intl.NumberFormat('nb-NO', {maximumFractionDigits: 2});
  function calculate() {
    const count = Number(field('count').value);
    const gap = field('gap').valueAsNumber;
    const time = field('time').valueAsNumber;
    const result = field('result');
    const tip = field('tip');
    if (!field('gap').validity.valid || !field('time').validity.valid || !Number.isFinite(gap + time)) {
      result.textContent = 'Velg en avstand fra 0,5 til 50 meter og 1–1 440 hele minutter.';
      tip.textContent = '';
      return;
    }
    const minutes = count * time;
    const hours = Math.floor(minutes / 60);
    result.textContent = number.format(count * gap * gap) + ' m² · ' +
      (hours ? number.format(hours) + ' t ' : '') + (minutes % 60) + ' min per økt';
    tip.textContent = count === 1 ? 'Hvor vil treet få lys, og hvem kan sjekke jorden og vanne når du er borte?' :
      count <= 5 ? 'Tegn inn trærne på et ark. Rekker vannslangen fram, og hvor vil du sette kassene når du plukker?' :
      count <= 25 ? 'Prøv å ta tiden på én rad. Husk veien fra det siste treet til stedet der kassene skal stå.' :
      count <= 100 ? 'Del lunden i felt. Hvem kan hjelpe til med å følge opp vanningen og bære kassene på høstedagen?' :
      'Planlegg arbeidslag, tilgang på vann og plass til transport. Avklar mottak med møllen før du fordeler plukkingen.';
  }
  root.addEventListener('input', calculate);
  calculate();
})();
