(() => {
  // regels.ts
  var laatste = 10;
  var minimum = 5;
  function nieuwBlad() {
    return {
      rijen: Array.from({ length: 4 }, () => ({ kruisjes: [], doorAnder: false })),
      misworpen: []
    };
  }
  function eigenSlot(rij) {
    return rij.kruisjes.includes(laatste);
  }
  function gesloten(rij) {
    return rij.doorAnder || eigenSlot(rij);
  }
  function punten(rij) {
    const n = rij.kruisjes.length + Number(eigenSlot(rij));
    return n * (n + 1) / 2;
  }
  function score(blad2) {
    const rijen2 = blad2.rijen.map(punten);
    const straf = blad2.misworpen.length * 5;
    const totaal2 = rijen2.reduce((som, n) => som + n, 0) - straf;
    const einde = blad2.misworpen.length === 4 || blad2.rijen.filter(gesloten).length >= 2;
    return { rijen: rijen2, straf, totaal: totaal2, einde };
  }
  function status(rij, positie) {
    if (rij.kruisjes.includes(positie)) return "aangekruist";
    if (gesloten(rij)) return "gesloten";
    if (rij.kruisjes.some((k) => k > positie)) return "overgeslagen";
    if (positie === laatste && rij.kruisjes.length < minimum) return "te vroeg";
    return "vrij";
  }
  function ontbrekend(rij) {
    return minimum - rij.kruisjes.length;
  }
  function aankruisen(rij, positie) {
    if (status(rij, positie) === "vrij") rij.kruisjes.push(positie);
  }
  function naWissen(rij, positie) {
    const kruisjes = rij.kruisjes.filter((k) => k !== positie);
    if (kruisjes.includes(laatste) && kruisjes.length <= minimum) {
      kruisjes.pop();
    }
    return { ...rij, kruisjes };
  }
  function geldigePosities(lijst, max) {
    return Array.isArray(lijst) && lijst.every((n, i) => Number.isInteger(n) && n >= 0 && n <= max && (i === 0 || lijst[i - 1] < n));
  }
  function geldigBlad(data) {
    if (!data || typeof data !== "object" || !("rijen" in data) || !("misworpen" in data)) return false;
    return geldigePosities(data.misworpen, 3) && Array.isArray(data.rijen) && data.rijen.length === 4 && data.rijen.every((rij) => rij && typeof rij.doorAnder === "boolean" && geldigePosities(rij.kruisjes, laatste) && (!eigenSlot(rij) || !rij.doorAnder && rij.kruisjes.length > minimum));
  }

  // scoreblad.ts
  var sleutel = "dice-dash:v1";
  var rijen = Array.from(document.querySelectorAll(".rij"), (element) => ({
    kleur: element.getAttribute("aria-label").toLowerCase(),
    getallen: Array.from(element.querySelectorAll(".getal")),
    slot: element.querySelector(".slot")
  }));
  var misworpen = document.querySelectorAll(".misworp");
  var scores = document.querySelectorAll(".score > span");
  var totaal = document.querySelector(".score strong");
  var titel = document.querySelector(".score div h2");
  var venster = document.querySelector("#melding");
  var terug = document.querySelector("#terug");
  var bevestig = document.querySelector("#bevestig");
  var opslag = document.querySelector("#opslag");
  var naamSleutel = "dice-dash:naam";
  var spelersnaam = document.querySelector("#spelersnaam");
  var naamvenster = document.querySelector("#naamvenster");
  var invoer = document.querySelector("#naam");
  document.querySelector("#speler").onclick = () => {
    invoer.value = spelersnaam.textContent;
    naamvenster.showModal();
    invoer.select();
  };
  naamvenster.querySelector('button[type="button"]').onclick = () => naamvenster.close();
  naamvenster.querySelector("form").onsubmit = () => {
    const naam = invoer.value.trim();
    spelersnaam.textContent = naam || invoer.placeholder;
    try {
      if (naam) localStorage.setItem(naamSleutel, naam);
      else localStorage.removeItem(naamSleutel);
    } catch {
      waarschuwing("Je naam blijft alleen tijdens dit bezoek beschikbaar.");
    }
  };
  var blad = nieuwBlad();
  try {
    spelersnaam.textContent = localStorage.getItem(naamSleutel)?.trim() || invoer.placeholder;
    const bewaard = localStorage.getItem(sleutel);
    if (bewaard !== null) {
      const data = JSON.parse(bewaard);
      if (!geldigBlad(data)) throw new Error("Ongeldig scoreblad");
      blad = data;
    }
  } catch {
    waarschuwing("Je vorige scoreblad kon niet worden geladen.");
  }
  function waarschuwing(tekst) {
    opslag.textContent = tekst;
    opslag.hidden = false;
  }
  function bewaar() {
    try {
      localStorage.setItem(sleutel, JSON.stringify(blad));
      opslag.hidden = true;
    } catch {
      waarschuwing("Opslaan lukt niet. Je score blijft alleen tijdens dit bezoek beschikbaar.");
    }
    toonBlad();
  }
  function melding(vraag, uitleg, keuze = "Begrepen", actie) {
    document.querySelector("#vraag").textContent = vraag;
    document.querySelector("#uitleg").textContent = uitleg;
    terug.hidden = !actie;
    bevestig.textContent = keuze;
    bevestig.onclick = () => {
      venster.close();
      if (actie) {
        actie();
        bewaar();
      }
    };
    venster.showModal();
    (actie ? terug : bevestig).focus();
  }
  terug.onclick = () => venster.close();
  function markeer(knop, gezet, nummer) {
    knop.setAttribute("aria-pressed", String(gezet));
    const kruis = knop.querySelector(".kruis");
    if (!gezet) {
      kruis?.remove();
      return;
    }
    if (kruis) return;
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", "kruis");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    const slag = document.createElementNS(ns, "path");
    const bocht = 42 + nummer * 7 % 17;
    slag.setAttribute("d", `M14 9 Q${bocht} 32 88 90 Q85 96 76 88 Q40 51 10 18 Q7 13 14 9
    M91 8 Q68 ${bocht - 10} 16 92 Q9 96 10 87 Q42 47 82 10 Q88 5 91 8`);
    slag.setAttribute("transform", `rotate(${nummer * 5 % 13 - 6} 50 50)`);
    svg.append(slag);
    knop.append(svg);
  }
  function toonBlad() {
    const stand = score(blad);
    rijen.forEach(({ kleur, getallen, slot }, i) => {
      const rij = blad.rijen[i];
      getallen.forEach((knop, j) => {
        const staat = status(rij, j);
        knop.dataset.status = staat;
        knop.setAttribute("aria-label", `${kleur} ${knop.textContent}, ${staat}`);
        markeer(knop, staat === "aangekruist", i * 12 + j);
      });
      const label = rij.doorAnder ? "gesloten door een ander" : eigenSlot(rij) ? "zelf gesloten" : "open";
      slot.setAttribute("aria-label", `Slot ${kleur}, ${label}`);
      markeer(slot, eigenSlot(rij), i * 12 + 11);
      slot.setAttribute("aria-pressed", String(gesloten(rij)));
      scores[i].textContent = String(stand.rijen[i]);
    });
    misworpen.forEach((knop, i) => {
      knop.setAttribute("aria-label", `Misworp ${i + 1}`);
      markeer(knop, blad.misworpen.includes(i), 48 + i);
    });
    scores[4].textContent = String(stand.straf);
    titel.textContent = stand.einde ? "Eindscore" : "Totaal";
    totaal.textContent = String(stand.totaal);
  }
  function tikGetal(i, j) {
    const rij = blad.rijen[i];
    const { kleur, getallen } = rijen[i];
    const getal = getallen[j].textContent;
    switch (status(rij, j)) {
      case "aangekruist": {
        const nieuw = naWissen(rij, j);
        let uitleg = "De score wordt opnieuw berekend.";
        if (eigenSlot(rij) && !eigenSlot(nieuw)) {
          uitleg = j === laatste ? "Ook het slot wordt gewist." : `Dan blijven er minder dan vijf eerdere kruisjes over. Ook ${kleur} ${getallen[laatste].textContent} en het slot worden gewist.`;
        }
        melding(`Kruisje bij ${kleur} ${getal} wissen?`, uitleg, "Wissen", () => {
          blad.rijen[i] = nieuw;
        });
        break;
      }
      case "gesloten":
        melding("Rij gesloten", `De rij voor ${kleur} is al gesloten. Je kunt hier geen getallen meer aankruisen.`);
        break;
      case "overgeslagen": {
        const vorige = getallen[rij.kruisjes[rij.kruisjes.length - 1]].textContent;
        melding("Getal overgeslagen", `Je hebt ${kleur} ${vorige} al aangekruist. Je mag alleen verder naar rechts, dus ${kleur} ${getal} blijft leeg.`);
        break;
      }
      case "te vroeg": {
        const nodig = ontbrekend(rij);
        melding("Nog te weinig kruisjes", `Je hebt ${rij.kruisjes.length} van de 5 benodigde kruisjes in deze rij. Zet eerst nog ${nodig === 1 ? "\xE9\xE9n kruisje" : nodig + " kruisjes"} voordat je ${getal} aankruist.`);
        break;
      }
      case "vrij":
        if (score(blad).einde && (j !== laatste || blad.misworpen.length === 4)) return afgelopen();
        aankruisen(rij, j);
        bewaar();
    }
  }
  function afgelopen() {
    melding("Spel afgelopen", "Je kunt nog een kruisje wissen om een fout te herstellen of een nieuw spel beginnen.");
  }
  rijen.forEach(({ kleur, getallen, slot }, i) => {
    getallen.forEach((knop, j) => {
      knop.onclick = () => tikGetal(i, j);
    });
    slot.onclick = () => {
      const rij = blad.rijen[i];
      if (eigenSlot(rij)) return tikGetal(i, laatste);
      if (rij.doorAnder) {
        melding(`Rij voor ${kleur} heropenen?`, "Je kruisjes blijven staan.", "Heropenen", () => {
          rij.doorAnder = false;
        });
      } else {
        if (blad.misworpen.length === 4) return afgelopen();
        melding(`Heeft iemand anders ${kleur} gesloten?`, "Je sluit de rij zonder extra punten.", "Rij sluiten", () => {
          rij.doorAnder = true;
        });
      }
    };
  });
  misworpen.forEach((knop, i) => {
    knop.onclick = () => {
      if (blad.misworpen.includes(i)) {
        melding("Misworp wissen?", "Je krijgt 5 punten terug.", "Wissen", () => {
          blad.misworpen = blad.misworpen.filter((n) => n !== i);
        });
      } else {
        if (score(blad).einde) return afgelopen();
        blad.misworpen.push(i);
        blad.misworpen.sort();
        bewaar();
      }
    };
  });
  document.querySelector("#nieuw").onclick = () => {
    melding("Nieuw spel beginnen?", "Alle kruisjes, sloten en misworpen worden gewist.", "Nieuw spel", () => {
      blad = nieuwBlad();
    });
  };
  toonBlad();
})();
