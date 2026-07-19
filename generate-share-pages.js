const fs = require('fs');
const path = require('path');

// Wczytanie pliku data.js i pobranie listingsData
const dataContent = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8');
let listingsData;
try {
    // Prosta ewaluacja kodu z data.js w celu pobrania tablicy
    listingsData = eval(dataContent + '; listingsData;');
} catch (err) {
    console.error('Błąd podczas parsowania data.js:', err);
    process.exit(1);
}

if (!listingsData || !Array.isArray(listingsData)) {
    console.error('Nie znaleziono prawidłowej tablicy listingsData w pliku data.js');
    process.exit(1);
}

// Funkcja oczyszczająca HTML do zwykłego tekstu pod kątem opisu meta
function cleanDescription(html) {
    if (!html) return '';
    // Usunięcie tagów HTML
    let text = html.replace(/<[^>]*>/g, ' ');
    // Zastąpienie wielu spacji jedną
    text = text.replace(/\s+/g, ' ').trim();
    // Skrócenie opisu do ok. 150 znaków
    if (text.length > 150) {
        text = text.substring(0, 147) + '...';
    }
    return text;
}

console.log('Generowanie stron przekierowań (share)...');

listingsData.forEach(listing => {
    if (!listing.shareLink) {
        console.log(`Pominięto ogłoszenie o ID: ${listing.id} (brak zdefiniowanego shareLink)`);
        return;
    }

    const title = listing.title;
    const desc = cleanDescription(listing.description);
    const id = listing.id;
    const shareLink = listing.shareLink;
    
    // Budowanie pełnej ścieżki do obrazka
    let imageUrl = listing.mainImage || 'image/logo/nopicture.png';
    if (!imageUrl.startsWith('http')) {
        imageUrl = `https://rentmaster.pages.dev/${imageUrl}`;
    }

    const htmlContent = `<!DOCTYPE html>
<html lang="pl">
<head>
    <meta charset="UTF-8">
    <title>${title} | RentMaster</title>
    
    <!-- Tagi Open Graph dla Facebooka / Social Media -->
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${desc}">
    <meta property="og:image" content="${imageUrl}">
    <meta property="og:url" content="https://rentmaster.pages.dev/${shareLink}">
    <meta property="og:type" content="article">
    <meta property="og:locale" content="pl_PL">

    <!-- Przekierowanie dla użytkownika -->
    <script>
        window.location.replace("/#oferta-${id}");
    </script>
</head>
<body>
    <p>Przekierowywanie do ogłoszenia...</p>
</body>
</html>
`;

    const outputPath = path.join(__dirname, shareLink);
    fs.writeFileSync(outputPath, htmlContent, 'utf8');
    console.log(`Wygenerowano: ${shareLink} -> /#oferta-${id}`);
});

console.log('Zakończono generowanie stron share.');
