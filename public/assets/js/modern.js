// Keep the current section visible, including nested menus and renewal types.
document.addEventListener('DOMContentLoaded', () => {
    const current = new URL(window.location.href);
    document.querySelectorAll('.nav-sidebar a.nav-link').forEach(link => {
        const destination = new URL(link.href, window.location.origin);
        if (link.getAttribute('href') === '#' || destination.origin !== current.origin) return;
        const matches = destination.pathname === current.pathname &&
            (!destination.search || destination.search === current.search);
        link.classList.toggle('active', matches);
        if (matches) {
            link.setAttribute('aria-current', 'page');
            const tree = link.closest('.nav-treeview');
            if (tree) {
                tree.style.display = 'block';
                tree.parentElement.classList.add('menu-open');
            }
        }
    });
});
