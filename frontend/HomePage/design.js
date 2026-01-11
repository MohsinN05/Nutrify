// Smooth scrolling for anchor links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }
    });
});

// Logout function (in case you are redirected here while logged in)
function logout() {
    localStorage.removeItem("nutrify_user");
    sessionStorage.removeItem("nutrify_user");
    window.location.reload();
}