(() => {
  // regels.ts
  var laatste = 10;
  var minimum = 5;
  function nieuwBlad() {
    return {
      rijen: Array.from({ length: 4 }, () => ({ kruisjes: [], doorAnder: false })),
      misworpen: [],
      geschiedenis: []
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
  function eindreden(blad) {
    if (blad.misworpen.length >= 4) return "Je hebt vier misworpen aangekruist.";
    if (blad.rijen.filter(gesloten).length >= 2) return "Twee kleuren zijn gesloten.";
    return "";
  }
  function score(blad2) {
    const rijen2 = blad2.rijen.map(punten);
    const straf = blad2.misworpen.length * 5;
    const totaal2 = rijen2.reduce((som, n) => som + n, 0) - straf;
    const einde = Boolean(eindreden(blad2));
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

  // delen.ts
  var anderSlot = 1 << laatste + 1;
  function masker(posities2) {
    return posities2.reduce((bits, i) => bits | 1 << i, 0);
  }
  function posities(bits, aantal) {
    return Array.from({ length: aantal }, (_, i) => i).filter((i) => bits & 1 << i);
  }
  function maakDeelbericht(naam, blad2, adres) {
    const code = blad2.rijen.map((rij) => {
      const bits = masker(rij.kruisjes) | (rij.doorAnder ? anderSlot : 0);
      return bits.toString(16).padStart(3, "0");
    }).join("") + masker(blad2.misworpen).toString(16);
    const url = new URL(adres);
    url.search = "";
    url.hash = `score=1.${encodeURIComponent(naam)}.${code}`;
    const { rijen: rijen2, totaal: totaal2, straf } = score(blad2);
    const text = [
      `\u{1F3B2} Dice Dash \xB7 ${naam}`,
      `\u{1F7E5} ${rijen2[0]}  \u{1F7E8} ${rijen2[1]}  \u{1F7E9} ${rijen2[2]}  \u{1F7E6} ${rijen2[3]}`,
      `Strafpunten: ${straf}`,
      `\u{1F3C6} ${totaal2} ${totaal2 === 1 ? "punt" : "punten"}`,
      "Bekijk mijn scoreblad \u{1F447}"
    ].join("\n");
    return { text, url: url.href };
  }
  function leesDeellink(hash) {
    const delen = /^#score=1\.(.+)\.([0-9a-f]{13})$/.exec(hash);
    if (!delen) return null;
    let naam;
    try {
      naam = decodeURIComponent(delen[1]).trim();
    } catch {
      return null;
    }
    if (!naam || /[\r\n]/.test(naam)) return null;
    const code = delen[2];
    const blad2 = nieuwBlad();
    blad2.rijen.forEach((rij, i) => {
      const bits = parseInt(code.slice(i * 3, i * 3 + 3), 16);
      rij.kruisjes = posities(bits, laatste + 1);
      rij.doorAnder = Boolean(bits & anderSlot);
    });
    blad2.misworpen = posities(parseInt(code[12], 16), 4);
    return geldigBlad(blad2) ? { naam, blad: blad2 } : null;
  }
  async function deelScore(bericht, apparaat) {
    if (apparaat.share) {
      try {
        await apparaat.share(bericht);
        return "gedeeld";
      } catch (fout) {
        if (fout instanceof Error && fout.name === "AbortError") return "geannuleerd";
      }
    }
    const tekst = `${bericht.text}
${bericht.url}`;
    try {
      await apparaat.clipboard.writeText(tekst);
      return "gekopieerd";
    } catch {
      return "handmatig";
    }
  }

  // scherm.ts
  function koppelSchermknop(knop, melding2) {
    function werkKnopBij() {
      const actief = !!document.fullscreenElement;
      knop.title = actief ? "Volledig scherm verlaten" : "Volledig scherm";
      knop.setAttribute("aria-label", knop.title);
      knop.setAttribute("aria-pressed", String(actief));
    }
    function toonHulp() {
      const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
      if (apple) {
        melding2(
          "Spelen zonder browserbalken",
          "Open Dice Dash in Safari. Tik in Safari op Deel \u2192 Zet op beginscherm. Zet \u2018Open als webapp\u2019 aan als je die optie ziet en tik op \u2018Voeg toe\u2019. Start daarna via het nieuwe icoon. Je huidige spel blijft in deze browser."
        );
      } else {
        melding2(
          "Volledig scherm niet beschikbaar",
          "Deze browser staat volledig scherm hier niet toe. Open Dice Dash rechtstreeks in je browser of kies \u2018App installeren\u2019 of \u2018Toevoegen aan startscherm\u2019 als je browser die optie biedt."
        );
      }
    }
    knop.onclick = async () => {
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          melding2("Volledig scherm verlaten", "Gebruik de terugknop van je apparaat of druk op Escape.");
        }
      } else if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
        try {
          await document.documentElement.requestFullscreen({ navigationUI: "hide" });
        } catch {
          toonHulp();
        }
      } else {
        toonHulp();
      }
    };
    document.addEventListener("fullscreenchange", werkKnopBij);
    werkKnopBij();
  }

  function vierEindscore(canvas) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.hidden = false;
    const schaal = Math.min(window.devicePixelRatio || 1, 2);
    const breedte = canvas.clientWidth;
    const hoogte = canvas.clientHeight;
    canvas.width = breedte * schaal;
    canvas.height = hoogte * schaal;
    ctx.scale(schaal, schaal);

    const spetteren = 1600;
    const dwarrelen = 1400;
    const laatsteUitbarsting = spetteren - 400;
    const kleuren = ["#ff7169", "#ffda62", "#55e6b3", "#6bcaff", "#fff5c3"];
    const straal = Math.min(breedte, hoogte) * .35;
    const deeltjes = [];
    for (const [start, x, y] of [[0, .22, .27], [230, .79, .19], [480, .87, .57],
      [730, .14, .61], [980, .42, .12], [laatsteUitbarsting, .76, .35]]) {
      for (let i = 0; i < 36; i++) {
        const hoek = (i + Math.random()) * Math.PI / 18;
        const afstand = straal * (.35 + Math.random() * .8);
        deeltjes.push({
          start, x: x * breedte, y: y * hoogte, hoek,
          dx: Math.cos(hoek) * afstand, dy: Math.sin(hoek) * afstand,
          kleur: kleuren[i % kleuren.length], glitter: i % 3 === 0,
          snelheid: .7 + Math.random() * .6
        });
      }
    }

    const begin = performance.now();
    function teken(nu) {
      const tijd = nu - begin;
      ctx.clearRect(0, 0, breedte, hoogte);
      if (tijd >= spetteren + dwarrelen) {
        canvas.hidden = true;
        return;
      }
      for (const d of deeltjes) {
        if (tijd < d.start) continue;
        const leeftijd = tijd - d.start;
        const vlucht = Math.min(1, leeftijd / 400);
        const afstand = 1 - (1 - vlucht) ** 3;
        const draai = leeftijd * .006 * d.snelheid + d.hoek;
        const val = Math.max(0, leeftijd - 200) / dwarrelen;
        const x = d.x + d.dx * afstand + Math.sin(draai) * vlucht * 12;
        const y = d.y + d.dy * afstand + val * hoogte * .34 * d.snelheid;
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = d.kleur;
        ctx.globalAlpha = Math.min(1, (spetteren + dwarrelen - tijd) / 500);
        if (vlucht < 1) {
          ctx.rotate(d.hoek);
          ctx.fillRect(-straal * .26 * (1 - vlucht), -1.5, straal * .26 * (1 - vlucht) + 3, 3);
        } else if (d.glitter) {
          const grootte = 4 + Math.sin(draai * 2) * 3;
          ctx.fillRect(-1, -grootte, 2, grootte * 2);
          ctx.fillRect(-grootte, -1, grootte * 2, 2);
        } else {
          ctx.rotate(draai);
          ctx.scale(Math.cos(draai * 1.5), 1);
          ctx.fillRect(-3, -5, 6, 10);
        }
        ctx.restore();
      }
      frame = requestAnimationFrame(teken);
    }
    let frame = requestAnimationFrame(teken);
    return () => {
      cancelAnimationFrame(frame);
      canvas.hidden = true;
    };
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
  var eindscherm = document.querySelector("#eindscherm");
  var stopConfetti;
  var venster = document.querySelector("#melding");
  var terug = document.querySelector("#terug");
  var bevestig = document.querySelector("#bevestig");
  var opslag = document.querySelector("#opslag");
  var geschiedenis = document.querySelector("#geschiedenis");
  var wijzigingen = document.querySelector("#wijzigingen");
  var sjabloon = document.querySelector("#wijziging");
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
      blad.geschiedenis = Array.isArray(data.geschiedenis) ? data.geschiedenis.filter(geldigeWijziging) : [];
    }
  } catch {
    waarschuwing("Je vorige scoreblad kon niet worden geladen.");
  }
  function waarschuwing(tekst) {
    opslag.textContent = tekst;
    opslag.hidden = false;
  }
  function geldigeWijziging(item) {
    return item && Number.isInteger(item.rij) && Number.isInteger(item.positie)
      && rijen[item.rij]?.getallen[item.positie] && typeof item.gezet === "boolean"
      && Number.isInteger(item.tijd) && Number.isFinite(new Date(item.tijd).getTime());
  }
  function toonWijziging({ rij, positie, gezet, tijd }) {
    const regel = sjabloon.content.firstElementChild.cloneNode(true);
    const { kleur, getallen } = rijen[rij];
    const getal = regel.querySelector(".historiegetal");
    getal.classList.add(kleur);
    getal.querySelector("b").textContent = getallen[positie].textContent;
    getal.querySelector("span").textContent = kleur;
    const actie = regel.querySelector(".actie");
    actie.textContent = gezet ? "Aangekruist" : "Verwijderd";
    actie.classList.toggle("verwijderd", !gezet);
    const datum = new Date(tijd);
    const twee = (n) => String(n).padStart(2, "0");
    const moment = regel.querySelector("time");
    moment.dateTime = datum.toISOString();
    moment.querySelector("strong").textContent = datum.toTimeString().slice(0, 8);
    moment.querySelector("span").textContent = [datum.getDate(), datum.getMonth() + 1, datum.getFullYear() % 100].map(twee).join("-");
    wijzigingen.prepend(regel);
  }
  function logGetal(rij, positie, gezet, tijd = Date.now()) {
    const item = { rij, positie, gezet, tijd };
    blad.geschiedenis.push(item);
    toonWijziging(item);
  }
  function bewaar() {
    try {
      localStorage.setItem(sleutel, JSON.stringify(blad));
      opslag.hidden = true;
    } catch {
      waarschuwing("Opslaan lukt niet. Je score blijft alleen tijdens dit bezoek beschikbaar.");
    }
    const stand = toonBlad();
    if (stand.einde) {
      toonEindscore(stand);
      stopConfetti = vierEindscore(eindscherm.querySelector("canvas"));
    }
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
  koppelSchermknop(document.querySelector("#scherm"), melding);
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
  function toonBlad(weergave = blad) {
    const stand = score(weergave);
    rijen.forEach(({ kleur, getallen, slot }, i) => {
      const rij = weergave.rijen[i];
      getallen.forEach((knop, j) => {
        const staat = status(rij, j);
        knop.dataset.status = staat;
        knop.setAttribute("aria-label", `${kleur} ${knop.textContent}, ${stand.einde ? "spel afgelopen" : staat}`);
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
      markeer(knop, weergave.misworpen.includes(i), 48 + i);
    });
    scores[4].textContent = String(stand.straf);
    titel.textContent = stand.einde ? "Eindscore" : "Totaal";
    totaal.textContent = String(stand.totaal);
    return stand;
  }
  function tikGetal(i, j) {
    const rij = blad.rijen[i];
    const { kleur, getallen } = rijen[i];
    const getal = getallen[j].textContent;
    switch (status(rij, j)) {
      case "aangekruist": {
        const nieuw = naWissen(rij, j);
        const wistSlot = eigenSlot(rij) && !eigenSlot(nieuw);
        let uitleg = "De score wordt opnieuw berekend.";
        if (wistSlot) {
          uitleg = j === laatste ? "Ook het slot wordt gewist." : `Dan blijven er minder dan vijf eerdere kruisjes over. Ook ${kleur} ${getallen[laatste].textContent} en het slot worden gewist.`;
        }
        melding(`Kruisje bij ${kleur} ${getal} wissen?`, uitleg, "Wissen", () => {
          const tijd = Date.now();
          if (j !== laatste && wistSlot) {
            logGetal(i, laatste, false, tijd);
          }
          logGetal(i, j, false, tijd);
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
        aankruisen(rij, j);
        logGetal(i, j, true);
        bewaar();
    }
  }
  function nieuweRonde() {
    blad = nieuwBlad();
    wijzigingen.replaceChildren();
  }
  function toonEindscore(stand = score(blad)) {
    document.querySelector("#eindscore").textContent = String(stand.totaal);
    document.querySelector("#eindreden").textContent = eindreden(blad);
    eindscherm.showModal();
  }
  function sluitEindscherm() {
    stopConfetti?.();
    stopConfetti = undefined;
    eindscherm.close();
  }
  eindscherm.oncancel = sluitEindscherm;
  document.querySelector("#bekijk").onclick = sluitEindscherm;
  document.querySelector("#opnieuw").onclick = () => {
    sluitEindscherm();
    nieuweRonde();
    bewaar();
  };
  function spelactie(actie) {
    return () => {
      if (eindreden(blad)) return toonEindscore();
      actie();
    };
  }
  rijen.forEach(({ kleur, getallen, slot }, i) => {
    getallen.forEach((knop, j) => {
      knop.onclick = spelactie(() => tikGetal(i, j));
    });
    slot.onclick = spelactie(() => {
      const rij = blad.rijen[i];
      if (eigenSlot(rij)) return tikGetal(i, laatste);
      if (rij.doorAnder) {
        melding(`Rij voor ${kleur} heropenen?`, "Je kruisjes blijven staan.", "Heropenen", () => {
          rij.doorAnder = false;
        });
      } else {
        melding(`Heeft iemand anders ${kleur} gesloten?`, "Je sluit de rij zonder extra punten.", "Rij sluiten", () => {
          rij.doorAnder = true;
        });
      }
    });
  });
  misworpen.forEach((knop, i) => {
    knop.onclick = spelactie(() => {
      if (blad.misworpen.includes(i)) {
        melding("Misworp wissen?", "Je krijgt 5 punten terug.", "Wissen", () => {
          blad.misworpen = blad.misworpen.filter((n) => n !== i);
        });
      } else {
        blad.misworpen.push(i);
        blad.misworpen.sort();
        bewaar();
      }
    });
  });
  document.querySelector("#nieuw").onclick = () => {
    melding("Nieuw spel beginnen?", "Alle kruisjes, sloten, misworpen en de geschiedenis van dit spel worden gewist.", "Nieuw spel", nieuweRonde);
  };
  var deelknop = document.querySelector("#delen");
  var gekopieerd = document.querySelector("#gekopieerd");
  var kopie = document.querySelector("#kopie");
  var verbergMelding;
  deelknop.onclick = async () => {
    const bericht = maakDeelbericht(spelersnaam.textContent, blad, location.href);
    const resultaat = await deelScore(bericht, navigator);
    if (resultaat === "gekopieerd") {
      gekopieerd.hidden = false;
      window.clearTimeout(verbergMelding);
      verbergMelding = window.setTimeout(() => {
        gekopieerd.hidden = true;
      }, 2500);
    } else if (resultaat === "handmatig") {
      const veld = kopie.querySelector("textarea");
      veld.value = bericht.text + "\n" + bericht.url;
      kopie.showModal();
      veld.select();
    }
  };
  function toonPagina() {
    if (eindscherm.open) sluitEindscherm();
    document.querySelectorAll("dialog[open]").forEach((venster2) => venster2.close());
    const gedeeld = leesDeellink(location.hash);
    geschiedenis.hidden = !!gedeeld;
    document.querySelector("#bediening").hidden = !!gedeeld;
    document.querySelector("#gedeeld").hidden = !gedeeld;
    document.querySelector("#afzender").textContent = gedeeld?.naam ?? "";
    document.querySelectorAll(".rij button, .misworp").forEach((knop) => {
      knop.disabled = !!gedeeld;
    });
    toonBlad(gedeeld?.blad);
    if (!gedeeld && location.hash.startsWith("#score=")) {
      melding("Ongeldige scorelink", "Het gedeelde scoreblad kon niet worden geopend. Je ziet je eigen scoreblad.");
    }
  }
  window.addEventListener("hashchange", toonPagina);
  blad.geschiedenis.forEach(toonWijziging);
  toonPagina();
})();
