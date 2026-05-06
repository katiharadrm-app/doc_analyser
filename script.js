document.addEventListener('DOMContentLoaded', () => {
    const navItems = document.querySelectorAll('.nav-item');
    const appFrame = document.getElementById('app-frame');
    const currentAppTitle = document.getElementById('current-app-title');

    navItems.forEach(item => {
        item.addEventListener('click', () => {
            // Check if it's already active to avoid reloading
            if (item.classList.contains('active')) return;

            // Update active state classes
            navItems.forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');

            // Get the target subfolder URL and the title of the app
            const targetUrl = item.getAttribute('data-target');
            const titleText = item.querySelector('.text').textContent;

            // Update Header Title
            currentAppTitle.textContent = titleText;

            // Trigger fade out animation
            appFrame.classList.add('fade-out');

            // Wait for fade out to complete before changing the source
            setTimeout(() => {
                appFrame.src = targetUrl;
                
                // Wait for the new iframe to load before fading back in
                appFrame.onload = () => {
                    appFrame.classList.remove('fade-out');
                };
            }, 300); // 300ms matches the CSS transition time
        });
    });
});
