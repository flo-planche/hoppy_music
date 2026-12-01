// Scripts partagés des pages internes Hoppy Music (sans dépendance).
(function () {
    // Garde-fou temporel : retire les éléments datés (ex. bouton de réservation)
    // dès que leur échéance est passée, en attendant la régénération du HTML.
    document.querySelectorAll('[data-hide-after]').forEach(function (el) {
        var limit = Date.parse(el.getAttribute('data-hide-after'));
        if (!isNaN(limit) && Date.now() >= limit) el.remove();
    });

    // E-mail anti-spam : adresse assemblée au clic, jamais en clair dans le HTML.
    var emailUser = 'culturelouvres';
    var emailDomain = 'gmail.com';
    document.querySelectorAll('.email-link').forEach(function (link) {
        link.addEventListener('click', function (e) {
            e.preventDefault();
            window.location.href = 'mailto:' + emailUser + '@' + emailDomain;
        });
    });
})();
