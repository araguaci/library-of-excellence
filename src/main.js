if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(err => console.log('SW registration failed:', err));
  });
}

import { translations } from './data/translations.js';

class App {
    constructor() {
        this.language = localStorage.getItem('lang') || 'pt';
        this.currentFilter = 'all';
        this.currentRoute = this.getRoute();
        this.completedVideos = JSON.parse(localStorage.getItem('completed_videos')) || [];
        
        this.init();
    }

    getRoute() {
        const hash = window.location.hash;
        if (hash.startsWith('#video/')) {
            return { page: 'detail', id: hash.split('/')[1] };
        }
        return { page: 'home' };
    }

    init() {
        window.addEventListener('hashchange', () => {
            this.currentRoute = this.getRoute();
            this.render();
        });

        this.render();
    }

    setLanguage(lang) {
        this.language = lang;
        localStorage.setItem('lang', lang);
        this.render();
    }

    setFilter(filter) {
        this.currentFilter = filter;
        this.render();
    }

    toggleComplete(id) {
        if (this.completedVideos.includes(id)) {
            this.completedVideos = this.completedVideos.filter(v => v !== id);
        } else {
            this.completedVideos.push(id);
        }
        localStorage.setItem('completed_videos', JSON.stringify(this.completedVideos));
        this.render();
    }

    get t() {
        return translations[this.language];
    }

    render() {
        const root = document.getElementById('app');
        root.innerHTML = '';
        
        // Render Header & Lang Switcher
        this.renderLangSwitcher(root);
        
        if (this.currentRoute.page === 'home') {
            this.renderHome(root);
        } else {
            this.renderDetail(root, this.currentRoute.id);
        }
        
        this.renderFooter(root);
    }

    renderLangSwitcher(parent) {
        const switcher = document.createElement('div');
        switcher.className = 'lang-switcher';
        ['pt', 'en', 'es'].forEach(lang => {
            const btn = document.createElement('button');
            btn.className = `lang-btn ${this.language === lang ? 'active' : ''}`;
            btn.textContent = lang.toUpperCase();
            btn.onclick = () => this.setLanguage(lang);
            switcher.appendChild(btn);
        });
        parent.appendChild(switcher);
    }

    renderHome(parent) {
        const completedCount = this.completedVideos.length;
        const totalCount = this.t.videos.length;
        const hero = document.createElement('header');
        hero.className = 'hero-masterpiece';
        hero.innerHTML = `
            <div class="hero-image-container">
                <img src="/assets/library_excellence_hero.png" alt="Library of Excellence" class="hero-visual">
                <div class="hero-overlay"></div>
            </div>
            <div class="container hero-content">
                <div class="validation-badge">
                    <i class="fa-solid fa-bolt"></i> ${this.t.ui.meta.curated}
                </div>
                <h1 class="title-gradient">${this.t.ui.title}</h1>
                <p class="hero-subtitle">${this.t.ui.subtitle}</p>
                
                <div class="progress-tracker glass">
                    <div class="progress-info">
                        <span>Progresso de Excelência</span>
                        <span>${completedCount} / ${totalCount}</span>
                    </div>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${(completedCount/totalCount)*100}%"></div>
                    </div>
                </div>

                <div class="filter-tabs">
                    ${Object.entries(this.t.ui.filters).map(([key, label]) => `
                        <button class="filter-btn ${this.currentFilter === key ? 'active' : ''}" 
                                onclick="window.app.setFilter('${key}')">
                            ${label}
                        </button>
                    `).join('')}
                </div>
            </div>
        `;
        parent.appendChild(hero);

        const main = document.createElement('main');
        main.className = 'container';
        const grid = document.createElement('div');
        grid.className = 'video-grid';
        
        const filteredVideos = this.t.videos.filter(v => 
            this.currentFilter === 'all' || v.category.toLowerCase() === this.currentFilter.toLowerCase()
        );

        filteredVideos.forEach(video => {
            const translatedCategory = this.t.ui.filters[video.category.toLowerCase()] || video.category;
            const isCompleted = this.completedVideos.includes(video.id);
            const videoId = this.extractVideoId(video.youtube_url);
            const thumbnailUrl = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
            const card = document.createElement('div');
            card.className = `video-card glass ${isCompleted ? 'completed' : ''}`;
            card.innerHTML = `
                <a href="#video/${video.id}" class="card-link-wrapper">
                    <div class="card-visual-container">
                        <img src="${thumbnailUrl}" alt="${video.title}" class="card-visual" 
                             onerror="this.onerror=null; this.src='/assets/cat_${video.category.toLowerCase()}.png'">
                        <div class="card-visual-overlay"></div>
                    </div>
                </a>
                <button class="complete-toggle floating ${isCompleted ? 'active' : ''}" 
                        onclick="window.app.toggleComplete('${video.id}')">
                    <i class="fa-${isCompleted ? 'solid' : 'regular'} fa-circle-check"></i>
                </button>
                <a href="#video/${video.id}" class="card-link-wrapper">
                    <div class="card-header">
                        <span class="category-tag">${translatedCategory}</span>
                        <h2>${video.title}</h2>
                        <p style="font-size: 0.875rem; color: var(--text-muted);">${video.description}</p>
                    </div>
                </a>
                <div class="card-footer centered">
                    <a href="#video/${video.id}" class="watch-link">
                        <span class="mono" style="letter-spacing: 0.1em; text-transform: uppercase;">${this.t.ui.actions.studyGuide}</span>
                    </a>
                </div>
            `;
            grid.appendChild(card);
        });

        main.appendChild(grid);
        parent.appendChild(main);
    }

    extractVideoId(url) {
        const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
        const match = url.match(regExp);
        return (match && match[2].length === 11) ? match[2] : null;
    }

    renderDetail(parent, id) {
        const video = this.t.videos.find(v => v.id === id);
        if (!video) {
            window.location.hash = '';
            return;
        }

        const container = document.createElement('div');
        container.className = 'container detail-view';
        
        const videoId = this.extractVideoId(video.youtube_url);
        
        container.innerHTML = `
            <a href="#" class="back-btn"><i class="fa-solid fa-arrow-left"></i> ${this.t.ui.actions.back}</a>
            <h1 class="title-gradient" style="font-size: 3rem; text-align: left;">${video.title}</h1>
            
            <div class="video-player">
                <iframe width="100%" height="100%" src="https://www.youtube.com/embed/${videoId}" 
                        frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                        allowfullscreen></iframe>
            </div>

            <div class="study-guide">
                <div class="glass" style="padding: 3rem; border-radius: 2rem;">
                    <span class="category-tag">${this.t.ui.filters[video.category.toLowerCase()] || video.category}</span>
                    <h3 class="brand-font">${this.t.ui.actions.studyGuide}</h3>
                    <p style="font-size: 1.125rem; color: var(--text-primary); line-height: 1.8;">${video.long_description}</p>
                </div>
            </div>
        `;
        
        parent.appendChild(container);
    }

    renderFooter(parent) {
        const footer = document.createElement('footer');
        footer.className = 'footer-branded';
        footer.innerHTML = `
            <div class="container" style="text-align: center;">
                <p style="font-family: 'Outfit'; text-transform: uppercase; letter-spacing: 0.2em; font-size: 0.75rem; color: var(--text-dim);">
                    ${this.t.ui.meta.footer}
                </p>
                <div style="margin-top: 2rem;">
                    <a href="https://artesdosul.com/" target="_blank" class="artesdosul-link">@artesdosul</a>
                </div>
            </div>
        `;
        parent.appendChild(footer);
    }
}

// Initialize and assign to window
window.app = new App();
