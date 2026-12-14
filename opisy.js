const ofertyOryginalne = [
    ...listingsData,
    ...(typeof majstergieldaListings !== 'undefined' ? majstergieldaListings : [])
];
let wszystkieOferty = ofertyOryginalne;

// Zmiany z panelu MajsterGiełdy; gdy portal nie odpowiada, używamy kopii z ostatniego importu
async function wczytajZmiany() {
    let zmiany = typeof zmianyAdmina !== 'undefined' ? zmianyAdmina : {};
    try {
        const res = await fetch('https://majstergielda.pl/api/v1/rentmaster', { signal: AbortSignal.timeout(2500) });
        if (res.ok) zmiany = (await res.json()).data;
    } catch (err) {
        console.warn('Zmiany z panelu niedostępne, używam kopii:', err);
    }
    wszystkieOferty = ofertyOryginalne.map(o => ({ ...o, ...zmiany[o.id] }));
}

let aktualnaGaleria = [];
let aktualnyIndeks = 0;
let aktualnyZoom = 1;

function zabezpieczLinkiZewnetrzne(kontener) {
    if (!kontener) return;
    kontener.querySelectorAll('a[target="_blank"]').forEach(link => {
        link.setAttribute('rel', 'noopener noreferrer');
    });
}

function generateListingCard(data) {
    // Generuje listę parametrów (np. metraż, pokoje)
    const paramsHTML = data.params && data.params.length > 0 
        ? `<p class="params">${data.params.map(p => `<i class="fas ${p.icon}"></i> ${p.text}`).join(' | ')}</p>` 
        : '';

    // Generuje cenę, jeśli istnieje
    const priceHTML = data.price 
        ? `<div class="price">${data.price.value.toLocaleString('pl-PL')} zł <span>${data.price.unit}</span></div>` 
        : '';

    // Generuje datę dostępności
    const availabilityHTML = data.availabilityDate 
        ? `<div class="availability"><i class="far fa-calendar-alt"></i> Dostępne: ${data.availabilityDate}</div>` 
        : '';

    // Dodaje specjalny styl dla obrazka, jeśli zdefiniowany
    const imageClass = data.imageStyle === 'contain' ? ' class="contain"' : '';

    // Nakładka statusu; isRented to starszy zapis statusu "closed"
    const status = data.status || (data.isRented ? 'closed' : 'active');
    const statusText = { reserved: 'REZERWACJA', closed: data.deal === 'sale' ? 'SPRZEDANE' : 'WYNAJĘTE' }[status];
    const rentedHTML = statusText 
        ? `<div class="rented-overlay"><div class="rented-text">${statusText}</div></div>` 
        : '';

    // Generuje badge "OKAZJA"
    const bargainBadge = data.isBargain 
        ? `<span class="badge-bargain">OKAZJA</span>` 
        : '';

    const sourceBadge = data.sourceUrl
        ? '<span class="source-badge">MajsterGiełda</span>'
        : '';
    const contactAction = data.sourceUrl
        ? ''
        : '<a href="tel:+48574322909" class="btn-call" title="Zadzwoń"><i class="fas fa-phone"></i></a>';
    const sourceLink = data.sourceUrl
        ? `<a class="source-link" href="${data.sourceUrl}" target="_blank" rel="noopener noreferrer">Pełne ogłoszenie i kontakt na MajsterGiełda.pl <i class="fas fa-external-link-alt" aria-hidden="true"></i></a>`
        : '';

    // Ustawienie zdjęcia głównego lub fallback (nopicture.png)
    const bgImage = data.mainImage ? data.mainImage : 'image/logo/nopicture.png';

    return `
        <div class="property-card ${data.isBargain ? 'bargain-card' : ''}" id="oferta-${data.id}" data-city="${data.city}" data-type="${data.type}" data-deal="${data.deal || 'rent'}">
            <div class="property-img" onclick="otworzGalerie('${data.id}')" role="button" tabindex="0" aria-label="Otwórz galerię zdjęć" onkeydown="if(event.key==='Enter'||event.key===' ')otworzGalerie('${data.id}')" >
                <img src="${bgImage}"${imageClass} alt="" loading="lazy" onerror="this.onerror=null;this.src='image/logo/nopicture.png'">
                <span class="badge">${data.badge}${data.deal === 'sale' ? ' · Sprzedaż' : ''}</span>
                ${bargainBadge}
                ${sourceBadge}
                ${rentedHTML}
                ${data.gallery && data.gallery.length > 0 ? '<div class="gallery-overlay"><i class="fas fa-camera"></i> Kliknij, aby zobaczyć galerię</div>' : ''}
            </div>
            <div class="property-content">
                <h3>${data.title}</h3>
                ${paramsHTML}
                ${priceHTML}
                ${availabilityHTML}
                <div class="buttons-container">
                    <button class="btn-view" onclick="pokazOpis('${data.id}', this)">Zobacz szczegóły</button>
                    ${contactAction}
                    <button class="btn-share" onclick="udostepnij('${data.id}')" title="Kopiuj link do ogłoszenia"><i class="fas fa-share-alt"></i></button>
                </div>
                ${sourceLink}
                <div id="opis-${data.id}" class="opis-animacja" style="color: var(--text-main); font-size: 0.95rem; line-height: 1.5;"></div>
            </div>
        </div>
    `;
}

function pokazOpis(listingId, przycisk) {
    const kontener = document.getElementById('opis-' + listingId);
    if (!kontener) return;

    const czyOtwarte = kontener.classList.contains('otwarte');

    if (!czyOtwarte) {
        const listing = wszystkieOferty.find(l => l.id === listingId);
        if (!listing) return;

        const szablon = document.createElement('template');
        szablon.innerHTML = listing.description || "Brak opisu.";
        // Mapa Google zapisuje cookies, więc ładujemy ją dopiero po kliknięciu
        szablon.content.querySelectorAll('iframe').forEach(mapa => {
            const przyciskMapy = document.createElement('button');
            przyciskMapy.type = 'button';
            przyciskMapy.className = 'btn-view map-consent';
            przyciskMapy.textContent = 'Pokaż mapę (Google)';
            przyciskMapy.onclick = () => {
                przyciskMapy.replaceWith(mapa);
                kontener.style.maxHeight = kontener.scrollHeight + 'px';
            };
            mapa.replaceWith(przyciskMapy);
        });
        kontener.replaceChildren(szablon.content);
        zabezpieczLinkiZewnetrzne(kontener);
        kontener.classList.add('otwarte');
        kontener.style.maxHeight = kontener.scrollHeight + "px";

        if (przycisk) {
            przycisk.innerText = "Ukryj szczegóły";
            przycisk.style.backgroundColor = "#e74c3c";
            przycisk.style.color = "white";
            przycisk.style.borderColor = "#e74c3c";

            setTimeout(() => {
                const card = przycisk.closest('.property-card');
                if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 300);
        }
    } else {
        kontener.style.maxHeight = null;
        kontener.classList.remove('otwarte');

        if (przycisk) {
            przycisk.innerText = "Zobacz szczegóły";
            przycisk.style.backgroundColor = "";
            przycisk.style.color = "";
            przycisk.style.borderColor = "";
        }
    }
}

function otworzGalerie(listingId) {
    const listing = wszystkieOferty.find(l => l.id === listingId);
    if (!listing || !listing.gallery || listing.gallery.length === 0) return;

    aktualnaGaleria = listing.gallery;
    aktualnyIndeks = 0;
    aktualnyZoom = 1;
    zaktualizujLightbox();
    document.getElementById('lightbox').style.display = 'flex';
}

function zamknijGalerie() {
    document.getElementById('lightbox').style.display = 'none';
}

function zmienZdjecie(kierunek) {
    aktualnyIndeks += kierunek;
    if (aktualnyIndeks < 0) aktualnyIndeks = aktualnaGaleria.length - 1;
    if (aktualnyIndeks >= aktualnaGaleria.length) aktualnyIndeks = 0;
    aktualnyZoom = 1;
    zaktualizujLightbox();
}

function zaktualizujLightbox() {
    const img = document.getElementById('lightbox-img');
    img.onerror = function() {
        this.src = 'image/logo/nopicture.png';
    };
    img.src = aktualnaGaleria[aktualnyIndeks];
    img.style.transform = `scale(${aktualnyZoom})`;
}

function zmienZoom(zmiana) {
    aktualnyZoom += zmiana;
    if (aktualnyZoom < 0.5) aktualnyZoom = 0.5;
    if (aktualnyZoom > 3.0) aktualnyZoom = 3.0;
    document.getElementById('lightbox-img').style.transform = `scale(${aktualnyZoom})`;
}

function filtrujOgloszenia() {
    const wybraneMiasto = document.getElementById('city').value;
    const wybranyTyp = document.getElementById('type').value;
    const wybranaOferta = document.getElementById('deal').value;
    const karty = document.querySelectorAll('.property-card');
    let znaleziono = false;

    karty.forEach(karta => {
        const miastoKarty = karta.getAttribute('data-city');
        const typKarty = karta.getAttribute('data-type');
        const zgodneMiasto = (wybraneMiasto === 'all' || wybraneMiasto === miastoKarty);
        const zgodnyTyp = (wybranyTyp === 'all' || wybranyTyp === typKarty);

        const zgodnaOferta = (wybranaOferta === 'all' || wybranaOferta === karta.getAttribute('data-deal'));

        if (zgodneMiasto && zgodnyTyp && zgodnaOferta) {
            karta.style.display = 'block';
            znaleziono = true;
        } else {
            karta.style.display = 'none';
        }
    });

    const komunikat = document.getElementById('no-results');
    if (komunikat) komunikat.style.display = znaleziono ? 'none' : 'block';
}
//Formularz kontaktowy - wysyłka AJAX i walidacja
function wyslijFormularz(event) {
    event.preventDefault();
    const form = event.target;
    const btn = form.querySelector('button');
    const originalText = btn.innerText;
    const telefonInput = form.querySelector('input[name="telefon"]');
    const telefon = telefonInput.value.replace(/\D/g, '');

    if (telefon.length !== 9) {
        alert("Numer telefonu musi składać się dokładnie z 9 cyfr.");
        return;
    }

    btn.innerText = 'Wysyłanie...';
    btn.disabled = true;
    const wrapper = document.querySelector('.contact-form-wrapper');

    fetch("https://formsubmit.co/ajax/zbyszekszczesny83@gmail.com", {
        method: "POST",
        headers: { 
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        },
        body: JSON.stringify({
            imie: form.querySelector('input[name="imie"]').value,
            telefon: form.querySelector('input[name="telefon"]').value,
            email: form.querySelector('input[name="email"]').value,
            wiadomosc: form.querySelector('textarea[name="wiadomosc"]').value,
            _subject: "Nowe zapytanie RentMaster",
            _captcha: "false",
            _autoresponse: "Dziękujemy za wiadomość! Otrzymaliśmy Twoje zgłoszenie i skontaktujemy się z Tobą wkrótce."
        })
    })
    .then(response => {
        if (response.ok) {
            const originalChildren = Array.from(wrapper.children);
            originalChildren.forEach(child => child.style.display = 'none');

            const successDiv = document.createElement('div');
            successDiv.className = 'form-success';
            successDiv.innerHTML = `
                <i class="fas fa-check-circle" style="font-size: 3rem; color: #2ecc71; margin-bottom: 20px;"></i>
                <h3>Dziękujemy za wiadomość!</h3>
                <p>Skontaktujemy się z Tobą w ciągu 24 godzin.</p>
                <button type="button" id="new-message-btn" class="btn-main" style="margin-top: 20px;">Wyślij kolejną wiadomość</button>
            `;
            wrapper.appendChild(successDiv);

            document.getElementById('new-message-btn').addEventListener('click', () => {
                successDiv.remove();
                originalChildren.forEach(child => child.style.display = '');
                form.reset();
                btn.innerText = originalText;
                btn.disabled = false;
            });
        } else {
            alert("Wystąpił problem z wysłaniem formularza. Spróbuj ponownie później.");
            throw new Error('Błąd wysyłki');
        }
    }).catch(error => {
        alert("Wystąpił błąd podczas wysyłania wiadomości. Spróbuj ponownie.");
        btn.innerText = originalText;
        btn.disabled = false;
    });
}

function formatujTelefon(input) {
    let numer = input.value.replace(/\D/g, '');
    numer = numer.substring(0, 9);

    if (numer.length > 6) {
        input.value = numer.substring(0, 3) + ' ' + numer.substring(3, 6) + ' ' + numer.substring(6);
    } else if (numer.length > 3) {
        input.value = numer.substring(0, 3) + ' ' + numer.substring(3);
    } else {
        input.value = numer;
    }
}

const mybutton = document.getElementById("btn-back-to-top");

window.onscroll = function() {
    if (!mybutton) return;
    if (document.body.scrollTop > 300 || document.documentElement.scrollTop > 300) {
        mybutton.style.display = "block";
    } else {
        mybutton.style.display = "none";
    }
};

function topFunction() {
    document.body.scrollTop = 0;
    document.documentElement.scrollTop = 0;
}

function udostepnij(listingId) {
    const listing = wszystkieOferty.find(l => l.id === listingId);
    let url;

    // Sprawdź czy oferta ma dedykowany plik do udostępniania (dla Facebooka)
    if (listing && listing.shareLink) {
        url = new URL(listing.shareLink, window.location.origin + '/').href;
    } else {
        url = window.location.origin + '/#oferta-' + listingId;
    }

    if (navigator.share) {
        navigator.share({
            title: 'RentMaster - Oferta',
            text: 'Sprawdź to ogłoszenie wynajmu:',
            url: url
        }).catch(err => console.log('Udostępnianie anulowane lub błąd:', err));
    } else {
        navigator.clipboard.writeText(url).then(() => {
            alert("Link do ogłoszenia został skopiowany do schowka!\nMożesz go teraz wkleić w SMS lub na Facebooku.");
        }).catch(err => {
            console.error('Błąd kopiowania: ', err);
            alert("Nie udało się skopiować linku automatycznie.");
        });
    }
}

function pokazTylkoUdostepnionaOferte(listingId) {
    const cards = document.querySelectorAll('.property-card');
    const aktywnaKarta = document.getElementById('oferta-' + listingId);
    if (!aktywnaKarta) return;

    cards.forEach(card => {
        card.style.display = card.id === ('oferta-' + listingId) ? 'block' : 'none';
    });

    const noResults = document.getElementById('no-results');
    if (noResults) noResults.style.display = 'none';

    let toolbar = document.getElementById('shared-listing-toolbar');
    if (!toolbar) {
        toolbar = document.createElement('div');
        toolbar.id = 'shared-listing-toolbar';
        toolbar.className = 'shared-listing-toolbar';
        toolbar.innerHTML = `
            <p>Wyświetlasz ofertę z udostępnionego linku.</p>
            <button type="button" class="btn-main" id="show-all-offers-btn">Pokaż wszystkie oferty</button>
        `;
        const ofertySection = document.getElementById('oferty');
        if (ofertySection) {
            const title = ofertySection.querySelector('.section-title');
            if (title) title.insertAdjacentElement('afterend', toolbar);
        }

        const resetBtn = document.getElementById('show-all-offers-btn');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                cards.forEach(card => card.style.display = 'block');
                toolbar.remove();
                history.replaceState(null, '', window.location.pathname);
                filtrujOgloszenia();
            });
        }
    }
}

window.addEventListener('DOMContentLoaded', async () => {
    const navToggle = document.getElementById('nav-toggle');
    const mainNav = document.getElementById('main-nav');
    if (navToggle && mainNav) {
        navToggle.addEventListener('click', () => {
            const czyOtwarte = mainNav.classList.toggle('open');
            navToggle.setAttribute('aria-expanded', String(czyOtwarte));
        });
        mainNav.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                mainNav.classList.remove('open');
                navToggle.setAttribute('aria-expanded', 'false');
            });
        });
    }

    const propertyGrid = document.querySelector('.property-grid');
    if (!propertyGrid) return;

    await wczytajZmiany();

    // Generowanie kart ogłoszeń - jeden zapis DOM zamiast pętli (lepsza wydajność)
    propertyGrid.innerHTML = wszystkieOferty
        .filter(listing => listing.enabled && !listing.hidden)
        .map(generateListingCard)
        .join('');

    // Uruchom filtrowanie na starcie, aby obsłużyć brak wyników lub domyślne filtry
    filtrujOgloszenia();

    // Ustaw odpowiednią ikonę w wyszukiwarce na starcie
    const typeSelect = document.getElementById('type');
    if (typeSelect) zmienIkoneTypu(typeSelect);

    // Otwieranie ogłoszenia z linku (hash)
    if (window.location.hash && window.location.hash.startsWith('#oferta-')) {
        const listingId = window.location.hash.substring(8); // #oferta- -> 8 znaków
        const card = document.getElementById('oferta-' + listingId);
        if (card) {
            const btn = card.querySelector('.btn-view');
            if (btn) pokazOpis(listingId, btn);
            pokazTylkoUdostepnionaOferte(listingId);
            setTimeout(() => {
                card.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 200);
        }
    }
});

const lightbox = document.getElementById('lightbox');
let touchStartX = 0;
let touchEndX = 0;

if (lightbox) {
    lightbox.addEventListener('touchstart', (event) => {
        touchStartX = event.changedTouches[0].screenX;
    }, { passive: true });

    lightbox.addEventListener('touchend', (event) => {
        touchEndX = event.changedTouches[0].screenX;
        handleGesture();
    });
}

function handleGesture() {
    if (aktualnyZoom > 1) return;
    const swipeThreshold = 50;

    if (touchEndX < touchStartX - swipeThreshold) zmienZdjecie(1);
    if (touchEndX > touchStartX + swipeThreshold) zmienZdjecie(-1);
}

function zmienIkoneTypu(select) {
    const icon = document.getElementById('type-icon');
    if (!icon) return;

    icon.className = 'fas'; // Reset klas, zostawiamy bazową FontAwesome

    switch (select.value) {
        case 'garage': icon.classList.add('fa-warehouse'); break;
        case 'storage': icon.classList.add('fa-boxes'); break;
        case 'apartment': icon.classList.add('fa-building'); break;
        case 'house': icon.classList.add('fa-home'); break;
        case 'commercial': icon.classList.add('fa-store'); break;
        case 'plot': icon.classList.add('fa-layer-group'); break;
        case 'other': icon.classList.add('fa-question-circle'); break;
        default: icon.classList.add('fa-warehouse'); break;
    }
}

// Obsługa PWA (Service Worker i Instalacja)
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js')
        .then(reg => console.log('Service Worker zarejestrowany:', reg))
        .catch(err => console.log('Błąd rejestracji Service Worker:', err));
}

let deferredPrompt;
const installBtn = document.getElementById('install-btn');

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (installBtn) installBtn.style.display = 'inline-block';
});

if (installBtn) {
    installBtn.addEventListener('click', (e) => {
        if (deferredPrompt) {
            deferredPrompt.prompt();
            deferredPrompt.userChoice.then((choiceResult) => {
                deferredPrompt = null;
            });
        }
    });
}

// Obsługa animacji Fade-in (Pojawianie się elementów przy przewijaniu)
document.addEventListener("DOMContentLoaded", () => {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1 });

    document.querySelectorAll('.fade-in-section').forEach(section => {
        observer.observe(section);
    });
});

// Obsługa trybu ciemnego (Dark Mode)
document.addEventListener("DOMContentLoaded", () => {
    const themeToggleBtn = document.getElementById('theme-toggle');
    if (!themeToggleBtn) return;

    const icon = themeToggleBtn.querySelector('i');
    
    // Zastosuj motyw przy startowaniu
    const savedTheme = localStorage.getItem('theme');
    const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    
    if (savedTheme === 'dark' || (!savedTheme && systemPrefersDark)) {
        document.body.classList.add('dark-mode');
        if (icon) {
            icon.className = 'fas fa-sun';
        }
    } else {
        document.body.classList.remove('dark-mode');
        if (icon) {
            icon.className = 'fas fa-moon';
        }
    }

    themeToggleBtn.addEventListener('click', () => {
        const isDark = document.body.classList.toggle('dark-mode');
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
        if (icon) {
            icon.className = isDark ? 'fas fa-sun' : 'fas fa-moon';
        }
    });
});
