// Google Analytics uruchamia się dopiero po zgodzie użytkownika
(() => {
    const GA_ID = 'G-GLXE62H2D6';
    const KEY = 'zgoda-analityka';

    function wlaczAnalityke() {
        window.dataLayer = window.dataLayer || [];
        window.gtag = function () { dataLayer.push(arguments); };
        gtag('js', new Date());
        gtag('config', GA_ID);
        const script = document.createElement('script');
        script.async = true;
        script.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
        document.head.appendChild(script);
    }

    function usunCookiesAnalityki() {
        document.cookie.split('; ').map(c => c.split('=')[0]).filter(n => n.startsWith('_ga')).forEach(n => {
            const wygasle = `${n}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
            document.cookie = wygasle;
            document.cookie = `${wygasle}; domain=${location.hostname}`;
        });
    }

    function zapisz(wybor) {
        const poprzedni = localStorage.getItem(KEY);
        localStorage.setItem(KEY, wybor);
        document.getElementById('cookie-banner').remove();
        if (wybor === 'tak' && poprzedni !== 'tak') wlaczAnalityke();
        if (wybor === 'nie') {
            usunCookiesAnalityki();
            // Działającego skryptu Google nie da się wyłączyć bez przeładowania
            if (poprzedni === 'tak') location.reload();
        }
    }

    function pokazBaner() {
        if (document.getElementById('cookie-banner')) return;
        const baner = document.createElement('div');
        baner.id = 'cookie-banner';
        baner.className = 'cookie-banner';
        baner.setAttribute('role', 'region');
        baner.setAttribute('aria-label', 'Zgoda na cookies');
        baner.innerHTML = `
            <p><strong>Cookies i statystyki.</strong> Za Twoją zgodą używamy Google Analytics, żeby wiedzieć, ile osób odwiedza stronę. Bez zgody strona działa tak samo. <a href="polityka-prywatnosci.html">Polityka prywatności</a></p>
            <div class="cookie-buttons">
                <button type="button" data-wybor="nie">Odrzucam</button>
                <button type="button" data-wybor="tak">Zgadzam się</button>
            </div>`;
        baner.querySelectorAll('button').forEach(b => b.addEventListener('click', () => zapisz(b.dataset.wybor)));
        document.body.appendChild(baner);
    }

    const wybor = localStorage.getItem(KEY);
    if (wybor === 'tak') wlaczAnalityke();
    else usunCookiesAnalityki();

    document.addEventListener('DOMContentLoaded', () => {
        if (!wybor) pokazBaner();
        document.querySelectorAll('.cookie-settings').forEach(b => b.addEventListener('click', pokazBaner));
    });
})();
