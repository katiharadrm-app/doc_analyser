document.addEventListener('DOMContentLoaded', () => {
    const navItems = document.querySelectorAll('.nav-item');
    const appFrame = document.getElementById('app-frame');
    const currentAppTitle = document.getElementById('current-app-title');
    const menuToggle = document.getElementById('menu-toggle');
    const sidebar = document.querySelector('.sidebar');
    const contentArea = document.querySelector('.content-area');

    // Toggle Sidebar
    menuToggle.addEventListener('click', (e) => {
        e.stopPropagation(); // Prevent this click from bubbling to document
        sidebar.classList.toggle('hidden');
        contentArea.classList.toggle('expanded');
    });

    // Hide sidebar when clicking outside of it (on the main document)
    document.addEventListener('click', (e) => {
        if (!sidebar.classList.contains('hidden')) {
            // If click is not inside the sidebar and not on the menu button
            if (!sidebar.contains(e.target) && !menuToggle.contains(e.target)) {
                sidebar.classList.add('hidden');
                contentArea.classList.add('expanded');
            }
        }
    });

    // Hide sidebar when clicking inside the iframe
    const bindIframeClick = () => {
        try {
            appFrame.contentWindow.document.addEventListener('click', () => {
                if (!sidebar.classList.contains('hidden')) {
                    sidebar.classList.add('hidden');
                    contentArea.classList.add('expanded');
                }
            });
        } catch (e) {
            console.log("Could not bind click event to iframe (CORS policy on file:// scheme)");
        }
        appFrame.classList.remove('fade-out');
    };

    // Bind initially if already loaded, or wait for load
    appFrame.addEventListener('load', bindIframeClick);

    // Tab Switching Logic
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            if (item.classList.contains('active')) return;

            navItems.forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');

            const targetUrl = item.getAttribute('data-target');
            const titleText = item.querySelector('.text').textContent;

            currentAppTitle.textContent = titleText;
            appFrame.classList.add('fade-out');

            setTimeout(() => {
                appFrame.src = targetUrl;
            }, 300);

            // Auto-hide sidebar when a tab is clicked for better UX
            sidebar.classList.add('hidden');
            contentArea.classList.add('expanded');
        });
    });
});
