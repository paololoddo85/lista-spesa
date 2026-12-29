/*
 * FIGURE: un disegno per ogni reparto (48×48) e il sacchetto della testata.
 * Sono testi fissi scritti qui: nella pagina entrano come SVG, senza mai mescolarsi a quello che scrivono le persone.
 */
(function () {
    'use strict';

    const DISEGNI = {
        frutta: '<path fill="#E23B34" d="M24 15c-4-4-16-3-16 10 0 10 7 18 12 18 2 0 3-1 4-1s2 1 4 1c5 0 12-8 12-18 0-13-12-14-16-10z"/><path fill="#FF8A78" d="M13 24c0-4 2-6 5-6-2 2-3 5-3 9-1 0-2-1-2-3z"/><path fill="#6B3E1E" d="M22.500 16c0-5 1-8 4-11l2.500 1.500c-3 3-3.500 5-3.500 9.500z"/><path fill="#5DB13C" d="M27 11c2-6 8-7 13-6-1 6-7 9-13 6z"/>',
        pane: '<path fill="#D9903D" d="M5 21c0-8 8-11 19-11s19 3 19 11c0 3-1 5-3 6v11H8V27c-2-1-3-3-3-6z"/><path fill="#F9DDA4" d="M9 21c0-5 6-7 15-7s15 2 15 7c0 2-1 3-3 3.500V34H12v-9.500C10 24 9 23 9 21z"/><path fill="#E3AC5F" d="M17 19l3-1 2 9-3 1zM26 19l3-1 2 9-3 1z"/>',
        carne: '<path fill="#3E92C9" d="M4 25c5-9 13-12 20-12 5 0 8 3 11 6l9-7c-1 5-1 9-1 13s0 8 1 13l-9-7c-3 3-6 6-11 6-7 0-15-3-20-12z"/><path fill="#BFE3F5" d="M6 28c5 2 17 3 28 2-3 3-6 5-10 5-7 0-13-2-18-7z"/><path fill="#26699A" d="M20 17c4 5 4 10 0 15l3 1c4-6 4-11 0-17z"/><circle cx="13" cy="22" r="2.400" fill="#12302A"/>',
        frigo: '<path fill="#FFD04A" d="M4 24L34 9c6 2 10 8 10 15z"/><path fill="#F5AE1C" d="M4 24h40v15H4z"/><path fill="#D98A0B" d="M12 30a3.500 3.500 0 107 0 3.500 3.500 0 10-7 0zM28 34a4 4 0 108 0 4 4 0 10-8 0zM25 27.500a2 2 0 104 0 2 2 0 10-4 0z"/><path fill="#F5AE1C" d="M27 18a3.500 2.200 0 107 0 3.500 2.200 0 10-7 0z"/>',
        dispensa: '<path fill="#D8352A" d="M12 16c0-3 3-3 3-6h18c0 3 3 3 3 6v24c0 2-1 4-4 4H16c-3 0-4-2-4-4z"/><path fill="#F7F1E1" d="M12 21h24v15H12z"/><path fill="#E8B62B" d="M14 4h20v7H14z"/><circle cx="24" cy="29.500" r="5" fill="#E23B34"/><path fill="#5DB13C" d="M19 25l4 .5 1-2.500 1 2.500 4-.5-3 2.500h-4z"/>',
        colazione: '<path fill="#C3CED3" d="M15 26h18l4 17H11z"/><path fill="#E3EAED" d="M20 26h4l-1 17h-6z"/><path fill="#93A3AA" d="M14 22h20v5H14z"/><path fill="#C3CED3" d="M10 10h23l1 13H15z"/><path fill="#E3EAED" d="M18 10h4l1 13h-4z"/><path fill="#93A3AA" d="M13 10l3-4h15l2 4z"/><path fill="#2C2A2A" d="M21.500 2h4v4h-4zM33 11h9v15h-4V15h-5z"/>',
        surgelati: '<path fill="#D9A566" d="M21 33h6v11a3 3 0 01-6 0z"/><path fill="#F0567A" d="M12 16a12 12 0 0124 0v19H12z"/><path fill="#FFF1D6" d="M12 24c3-3 5 1 8-1s5 2 8 0 5 1 8-1v13H12z"/><path fill="#FF9FB4" d="M17 14c0-3 1-5 3-6v11c0 2-3 2-3 0z"/>',
        bevande: '<path fill="#2E8B57" d="M19 4h10v10c0 4 6 5 6 11v16c0 2-1 3-3 3H16c-2 0-3-1-3-3V25c0-6 6-7 6-11z"/><path fill="#E8B62B" d="M18.500 3h11v7h-11z"/><path fill="#F7F1E1" d="M13 27h22v10H13z"/><path fill="#8E2A5B" d="M20 30a2 2 0 104 0 2 2 0 10-4 0zM24 30a2 2 0 104 0 2 2 0 10-4 0zM22 33.500a2 2 0 104 0 2 2 0 10-4 0z"/>',
        casa: '<path fill="#F26B21" d="M14 5h17l5 4v4h-9v5h-9v-5h-4z"/><path fill="#12302A" d="M9 6h5v6H9zM27 13h4c0 3 1 5 3 6l-2 2c-3-2-5-5-5-8z"/><path fill="#4CB4E7" d="M18 18h9c0 5 7 6 7 13v10c0 2-1 3-3 3H15c-2 0-3-1-3-3V31c0-7 6-8 6-13z"/><path fill="#fff" d="M12 30h22v8H12z"/><path fill="#F26B21" d="M16 32.500h14v3H16z"/>',
        igiene: '<path fill="#F48FB6" d="M5 27c0-4 3-6 7-6h24c4 0 7 2 7 6v8c0 4-3 6-7 6H12c-4 0-7-2-7-6z"/><path fill="#FBC4DA" d="M5 27c0-4 3-6 7-6h24c4 0 7 2 7 6s-3 6-7 6H12c-4 0-7-2-7-6z"/><path fill="#F48FB6" d="M15 25.500h18v3H15z"/><path fill="#9ED8F2" d="M9 14a5 5 0 1010 0 5 5 0 10-10 0zM21 9a4 4 0 108 0 4 4 0 10-8 0zM30 16a3 3 0 106 0 3 3 0 10-6 0z"/><path fill="#fff" d="M11 12.500a1.500 1.500 0 103 0 1.500 1.500 0 10-3 0zM22.500 7.800a1.200 1.200 0 102.400 0 1.200 1.200 0 10-2.400 0z"/>',
        animali: '<path fill="#F0923B" d="M7 6l11 7h12l11-7v20c0 10-7 16-17 16S7 36 7 26z"/><path fill="#FFC9A3" d="M10 11l5 4-4 4zM38 11l-5 4 4 4z"/><path fill="#fff" d="M15 33c0-4 4-6 9-6s9 2 9 6-4 7-9 7-9-3-9-7z"/><path fill="#12302A" d="M14 23a2.400 2.400 0 104.800 0 2.400 2.400 0 10-4.800 0zM29.200 23a2.400 2.400 0 104.800 0 2.400 2.400 0 10-4.800 0zM21 29h6l-3 3.500z"/><path fill="#C96A17" d="M22.500 13h3v6h-3zM17.500 13h3v4h-3zM27.500 13h3v4h-3z"/>',
        altro: '<path fill="#7A4A1E" d="M12 22C12 10 17 5 24 5s12 5 12 17h-4c0-9-3-13-8-13s-8 4-8 13z"/><path fill="#E0A24B" d="M7 24h34l-4 19H11z"/><path fill="#B97828" d="M9 29h30l-.7 3H9.700zM10 36h28l-.7 3H10.700zM17 24h3l1 19h-3zM28 24h3l-1 19h-3z"/><path fill="#C98A35" d="M5 20h38v6H5z"/>'
    };

    // Contorno bianco, come un adesivo: così ogni disegno si stacca da qualsiasi colore
    const adesivo = (reparto) => {
        const d = DISEGNI[reparto] || DISEGNI.altro;
        return `<g class="contorno">${d}</g>${d}`;
    };

    function figura(reparto) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '-3 -3 54 54');
        svg.setAttribute('class', 'figura');
        svg.setAttribute('aria-hidden', 'true');
        svg.innerHTML = adesivo(reparto);
        return svg;
    }

    // Posti nel sacchetto: prima quelli dietro, poi quelli davanti
    const POSTI = [[37, 3, -4], [12, 14, -16], [62, 13, 14], [26, 25, 8], [50, 26, -9]];

    /* Disegna nel sacchetto fino a cinque prodotti { id, reparto }; quelli in "nuovi" ci cadono dentro. */
    function riempiSacchetto(svg, prodotti, nuovi) {
        const cose = prodotti.slice(0, POSTI.length).map((p, i) => {
            const [x, y, giro] = POSTI[i];
            return `<g transform="translate(${x} ${y}) rotate(${giro} 23 23)"><g class="${nuovi.has(p.id) ? 'cade' : ''}"><svg width="46" height="46" viewBox="-3 -3 54 54">${adesivo(p.reparto)}</svg></g></g>`;
        });
        svg.innerHTML = '<path fill="#C99A00" d="M18 56l6-6h72l6 6v10H18z"/>' + cose.join('')
            + '<path fill="#FFD21F" d="M18 56h84l-4 60H22z"/><path fill="#EDBE00" d="M86 56h16l-4 60H86z"/>'
            + '<path fill="none" stroke="#12302A" stroke-width="8" d="M42 86l11 11 22-23"/>';
    }

    window.LISTA_FIGURE = { figura, riempiSacchetto };
})();
