if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(err => console.log('SW registration failed:', err));
  });
}

import { translations } from './data/translations.js';

/**
 * HOOKS SYSTEM
 */
const useFilter = (initial = 'all', onUpdate) => {
    let state = initial;
    return {
        get: () => state,
        set: (val) => {
            state = val;
            onUpdate();
        }
    };
};

const useLanguage = (initial = 'pt', onUpdate) => {
    let state = localStorage.getItem('lang') || initial;
    return {
        get: () => state,
        set: (val) => {
            state = val;
            localStorage.setItem('lang', val);
            onUpdate();
        }
    };
};

const useCompletedVideos = (onUpdate) => {
    let state = JSON.parse(localStorage.getItem('completed_videos')) || [];
    return {
        get: () => state,
        toggle: (id) => {
            if (state.includes(id)) {
                state = state.filter(v => v !== id);
            } else {
                state.push(id);
            }
            localStorage.setItem('completed_videos', JSON.stringify(state));
            onUpdate();
        }
    };
};

const useDeepFocus = (onUpdate) => {
    let state = false;
    return {
        get: () => state,
        toggle: () => {
            state = !state;
            onUpdate();
        }
    };
};

const useSearch = (onUpdate) => {
    let query = '';
    return {
        get: () => query,
        set: (val) => {
            query = val;
            onUpdate();
        }
    };
};

const useNotes = (onUpdate) => {
    let state = JSON.parse(localStorage.getItem('study_notes')) || {};
    return {
        get: (id) => state[id] || '',
        set: (id, val) => {
            state[id] = val;
            localStorage.setItem('study_notes', JSON.stringify(state));
            onUpdate();
        }
    };
};

/**
 * APP MODULE
 */
class App {
    constructor() {
        this.filter = useFilter('all', () => this.render());
        this.lang = useLanguage('pt', () => this.render());
        this.completed = useCompletedVideos(() => this.render());
        this.deepFocus = useDeepFocus(() => this.render());
        this.notes = useNotes(() => {}); 
        this.search = useSearch(() => this.render());
        
        // Startup flag for one-time loader
        this.isAppStarting = true;
        
        // Check if landing has been dismissed this session
        this.landingActive = !sessionStorage.getItem('landing_dismissed');
        
        this.currentRoute = this.getRoute();
        this.init();
    }

    getRoute() {
        const hash = window.location.hash;
        if (hash.startsWith('#video/')) {
            return { page: 'detail', id: hash.split('/')[1] };
        }
        if (hash === '#investigar') {
            return { page: 'investigar' };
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

    get t() {
        return translations[this.lang.get()];
    }

    async render() {
        const root = document.getElementById('app');
        
        if (this.isAppStarting) {
            this.showFishingLoader(root);
            await new Promise(r => setTimeout(r, 600));
            this.isAppStarting = false;
        }

        root.innerHTML = '';
        
        if (this.landingActive) {
            this.renderLanding(root);
            return;
        }

        const progress = this.completed.get().length / this.t.videos.length;
        document.body.style.setProperty('--progressive-clarity', 1 - (progress * 0.8));
        document.body.classList.toggle('deep-focus-active', this.deepFocus.get());

        if (!this.deepFocus.get()) {
            this.renderLangSwitcher(root);
        }
        
        if (this.currentRoute.page === 'home' || this.currentRoute.page === 'investigar') {
            this.renderHome(root);
        } else {
            this.renderDetail(root, this.currentRoute.id);
        }
        
        if (!this.deepFocus.get()) {
            this.renderHighlights(root);
            this.renderFooter(root);
        }
    }

    /**
     * COMPONENT RENDERERS
     */
    renderLanding(parent) {
        const landing = document.createElement('div');
        landing.className = 'landing-masterpiece';
        landing.innerHTML = `
            <div class="landing-bg-container">
                <img src="/assets/library_entry_splash.png" class="landing-bg-visual" alt="Sanctuary of Knowledge">
                <div class="landing-bg-overlay"></div>
            </div>
            <div class="landing-content">
                <div class="landing-card glass">
                    <div class="brand-badge"><i class="fa-solid fa-crown"></i> ${this.t.ui.meta.vault_link.replace('Vault', '')} Masterpiece</div>
                    <h1 class="title-gradient">${this.t.ui.landing.title}</h1>
                    <p class="landing-intro">${this.t.ui.landing.intro}</p>
                    <button class="randomizer-btn glass enter-library-btn" onclick="window.app.enterLibrary()">
                        ${this.t.ui.landing.enter_btn} <i class="fa-solid fa-arrow-right-long"></i>
                    </button>
                    <div class="landing-meta">@artesdosul curation system v2.0</div>
                </div>
            </div>
        `;
        parent.appendChild(landing);
    }

    enterLibrary() {
        const landing = document.querySelector('.landing-masterpiece');
        if (landing) {
            landing.classList.add('fade-out');
            setTimeout(() => {
                this.landingActive = false;
                sessionStorage.setItem('landing_dismissed', 'true');
                this.render();
            }, 800);
        }
    }
    showFishingLoader(parent) {
        const loader = document.createElement('div');
        loader.className = 'fishing-loader';
        loader.innerHTML = `
            <div class="fishing-hook"></div>
            <p class="patience-text">${this.t.ui.loader.patience}</p>
        `;
        parent.appendChild(loader);
    }

    renderLangSwitcher(parent) {
        const switcher = document.createElement('div');
        switcher.className = 'lang-switcher';
        ['pt', 'en', 'es'].forEach(l => {
            const btn = document.createElement('button');
            btn.className = `lang-btn ${this.lang.get() === l ? 'active' : ''}`;
            btn.textContent = l.toUpperCase();
            btn.onclick = () => this.lang.set(l);
            switcher.appendChild(btn);
        });
        parent.appendChild(switcher);
    }

    renderHome(parent) {
        this.renderHero(parent);
        this.renderVideoGrid(parent);
        this.renderAchievements(parent);
        this.renderConnectTheDots(parent);
    }

    renderHero(parent) {
        const isInvestigar = this.currentRoute.page === 'investigar';
        const completedCount = this.completed.get().length;
        const totalCount = this.t.videos.length;
        
        const title = isInvestigar ? this.t.ui.filters.investigar : this.t.ui.title;
        const subtitle = isInvestigar ? this.t.ui.header.investigation_subtitle : this.t.ui.subtitle;

        const hero = document.createElement('header');
        hero.className = 'hero-masterpiece';
        hero.innerHTML = `
            <div class="hero-image-container">
                <img src="/assets/library_excellence_hero.png" alt="Library of Excellence" class="hero-visual">
                <div class="hero-overlay"></div>
            </div>
            <div class="container hero-content">
                <div class="validation-badge">
                    <i class="fa-solid fa-${isInvestigar ? 'vault' : 'bolt'}"></i> ${isInvestigar ? this.t.ui.meta.vault_link : this.t.ui.meta.curated}
                </div>
                <h1 class="title-gradient">${title}</h1>
                <p class="hero-subtitle">${subtitle}</p>
                
                ${!isInvestigar ? `
                <div class="progress-tracker glass">
                    <div class="progress-info">
                        <span>${this.t.ui.header.progress_label}</span>
                        <span>${completedCount} / ${totalCount}</span>
                    </div>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${(completedCount/totalCount)*100}%"></div>
                    </div>
                </div>

                <div class="filter-tabs">
                    ${Object.entries(this.t.ui.filters).filter(([k]) => k !== 'investigar').map(([key, label]) => `
                        <button class="filter-btn ${this.filter.get() === key ? 'active' : ''} ${key === 'hamming' ? 'hamming-btn' : ''}" 
                                onclick="window.app.filter.set('${key}')">
                            ${key === 'hamming' ? '<i class="fa-solid fa-bolt"></i> ' : ''}${label}
                        </button>
                    `).join('')}
                </div>

                <div class="hero-actions">
                    <button class="randomizer-btn glass" onclick="window.app.randomizeChallenge()">
                        <i class="fa-solid fa-shuffle"></i> ${this.t.ui.header.challenge_btn}
                    </button>
                </div>
                ` : `
                <div class="hero-actions" style="gap: 2rem;">
                    <a href="#" class="randomizer-btn glass" style="text-decoration: none;">
                        <i class="fa-solid fa-arrow-left"></i> ${this.t.ui.actions.back}
                    </a>
                    <a href="#" class="randomizer-btn glass" style="text-decoration: none; border-color: var(--accent-orange); color: var(--accent-orange);">
                        <i class="fa-solid fa-star"></i> ${this.t.ui.actions.curated_resources}
                    </a>
                </div>
                `}
            </div>
            ${this.search.get() ? `
                <div class="container search-indicator-container">
                    <div class="search-active-indicator glass">
                        <span><i class="fa-solid fa-magnifying-glass"></i> <strong style="color: var(--accent-cyan);">${this.search.get()}</strong></span>
                        <button class="clear-search-btn" onclick="window.app.search.set('')">
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                    </div>
                </div>
            ` : ''}
        `;
        parent.appendChild(hero);
    }

    renderVideoGrid(parent) {
        const isInvestigar = this.currentRoute.page === 'investigar';
        const main = document.createElement('main');
        main.className = 'container';
        const grid = document.createElement('div');
        grid.className = 'video-grid';
        
        const filteredVideos = this.t.videos.filter(v => {
            const query = this.search.get().toLowerCase();
            const matchesSearch = !query || 
                v.title.toLowerCase().includes(query) || 
                v.description.toLowerCase().includes(query) ||
                (v.tags && v.tags.some(t => t.toLowerCase().includes(query))) ||
                (v.connection_hooks && v.connection_hooks.some(h => h.toLowerCase().includes(query)));

            if (!matchesSearch) return false;

            if (isInvestigar) return v.category.toLowerCase() === 'investigar';
            if (v.category.toLowerCase() === 'investigar') return false; // Hide investigation videos from main grid
            
            if (this.filter.get() === 'all') return true;
            if (this.filter.get() === 'hamming') return (v.hamming_impact_score || 0) >= 9;
            return v.category.toLowerCase() === this.filter.get().toLowerCase();
        });

        if (!isInvestigar && this.filter.get() === 'hamming') {
            filteredVideos.sort((a,b) => (b.hamming_impact_score || 0) - (a.hamming_impact_score || 0));
        }

        filteredVideos.forEach(video => grid.appendChild(this.createVideoCard(video)));
        main.appendChild(grid);
        parent.appendChild(main);
    }

    renderAchievements(parent) {
        const completedIds = this.completed.get();
        const completedVideos = this.t.videos.filter(v => completedIds.includes(v.id));
        const notes = JSON.parse(localStorage.getItem('study_notes') || '{}');
        const notesCount = Object.values(notes).filter(n => n.length > 20).length;

        const hasIntellectual = completedVideos.some(v => ['intellectual', 'success'].includes(v.category.toLowerCase()));
        const hasCreative = completedVideos.some(v => ['creativity', 'mindset'].includes(v.category.toLowerCase()));
        
        const badges = [
            {
                id: 'ambiguity',
                name: 'Ambiguity Tolerance',
                icon: 'fa-yin-yang',
                unlocked: hasIntellectual && hasCreative,
                description: 'Mastered conflicting spectra of thought.'
            },
            {
                id: 'high-signal',
                name: 'Signal Seeker',
                icon: 'fa-bolt-lightning',
                unlocked: completedVideos.filter(v => (v.hamming_impact_score || 0) >= 9).length >= 3,
                description: 'Prioritized high-impact knowledge.'
            },
            {
                id: 'synthesizer',
                name: 'Master Synthesizer',
                icon: 'fa-brain',
                unlocked: notesCount >= 5,
                description: 'Refined thoughts into original insights.'
            }
        ];

        const section = document.createElement('section');
        section.className = 'container achievements-section';
        section.innerHTML = `
            <h3 class="brand-font" style="text-align: center; color: var(--text-dim); text-transform: uppercase; letter-spacing: 0.2em; font-size: 0.8rem; margin-bottom: 2rem;">${this.t.ui.achievements.title}</h3>
            <div class="achievement-grid">
                ${badges.map(b => `
                    <div class="badge-card ${b.unlocked ? 'unlocked' : ''}">
                        <div class="badge-icon"><i class="fa-solid ${b.icon}"></i></div>
                        <h5>${b.name}</h5>
                        <p style="font-size: 0.7rem; color: var(--text-dim); margin-top: 0.5rem;">${b.description}</p>
                    </div>
                `).join('')}
            </div>
        `;
        parent.appendChild(section);
    }

    renderConnectTheDots(parent) {
        const completedIds = this.completed.get();
        if (completedIds.length < 2) return;

        const completedVideos = this.t.videos.filter(v => completedIds.includes(v.id));
        const allTags = [...new Set(completedVideos.flatMap(v => v.tags || []))];
        
        if (allTags.length === 0) return;

        const section = document.createElement('section');
        section.className = 'container connection-map';
        section.innerHTML = `
            <h3>${this.t.ui.dots.title}</h3>
            <div class="dot-links">
                ${allTags.map(tag => `
                    <div class="dot-chip glass">
                        <i class="fa-solid fa-circle"></i> ${tag}
                    </div>
                `).join('')}
            </div>
            <p style="text-align: center; color: var(--text-dim); margin-top: 2rem; font-size: 0.8rem; font-style: italic;">
                ${this.t.ui.dots.quote}
            </p>
        `;
        parent.appendChild(section);
    }

    createVideoCard(video) {
        const translatedCategory = this.t.ui.filters[video.category.toLowerCase()] || video.category;
        const isCompleted = this.completed.get().includes(video.id);
        const videoId = this.extractVideoId(video.youtube_url);
        const thumbnailUrl = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
        
        const card = document.createElement('div');
        card.className = `video-card glass ${isCompleted ? 'completed' : ''}`;
        
        const impactBadge = video.hamming_impact_score ? `
            <div class="impact-shield" title="Hamming Impact Score">
                <i class="fa-solid fa-shield-halved"></i> ${video.hamming_impact_score}
            </div>
        ` : '';

        card.innerHTML = `
            <a href="#video/${video.id}" class="card-link-wrapper">
                <div class="card-visual-container">
                    <img src="${thumbnailUrl}" alt="${video.title}" class="card-visual" 
                         onerror="if(this.src.includes('hqdefault')){this.src=this.src.replace('hqdefault','mqdefault')}else{this.onerror=null; this.src='/assets/cat_${video.category.toLowerCase()}.png'}">
                    <div class="card-visual-overlay"></div>
                    ${impactBadge}
                </div>
            </a>
            <button class="complete-toggle floating ${isCompleted ? 'active' : ''}" 
                    onclick="window.app.completed.toggle('${video.id}')">
                <i class="fa-${isCompleted ? 'solid' : 'regular'} fa-circle-check"></i>
            </button>
            <a href="#video/${video.id}" class="card-link-wrapper">
                <div class="card-header">
                    <span class="category-tag">${translatedCategory}</span>
                    <h2>${video.title}</h2>
                    <p style="font-size: 0.875rem; color: var(--text-muted);">${video.description}</p>
                    ${video.tags ? `<div class="card-tags">${video.tags.map(t => `<span class="mini-tag">#${t}</span>`).join('')}</div>` : ''}
                </div>
            </a>
        `;
        return card;
    }

    renderDetail(parent, id) {
        const video = this.t.videos.find(v => v.id === id);
        if (!video) { window.location.hash = ''; return; }

        const isFocus = this.deepFocus.get();
        const container = document.createElement('div');
        container.className = `container detail-view ${isFocus ? 'focus-active' : ''}`;
        
        const videoId = this.extractVideoId(video.youtube_url);
        
        container.innerHTML = `
            ${!isFocus ? `<a href="#" class="back-btn"><i class="fa-solid fa-arrow-left"></i> ${this.t.ui.actions.back}</a>` : ''}
            <div class="detail-header">
                <div class="detail-title-group">
                    ${!isFocus ? `<span class="category-badge-large">${this.t.ui.filters[video.category.toLowerCase()] || video.category}</span>` : ''}
                    <h1 class="title-gradient">${video.title}</h1>
                </div>
                <div class="detail-actions">
                    <button class="focus-toggle ${isFocus ? 'active' : ''}" onclick="window.app.deepFocus.toggle()">
                        <i class="fa-solid fa-eye${isFocus ? '-slash' : ''}"></i> ${isFocus ? this.t.ui.actions.focus_off : this.t.ui.actions.focus_on}
                    </button>
                    ${!isFocus && video.hamming_impact_score ? `
                        <div class="impact-metric glass">
                            <span class="impact-label">${this.t.ui.detail.impact_label}</span>
                            <span class="impact-value">${video.hamming_impact_score}/10</span>
                        </div>
                    ` : ''}
                </div>
            </div>
            
            <div class="video-player ${isFocus ? 'maximized' : ''}">
                <iframe width="100%" height="100%" src="https://www.youtube.com/embed/${videoId}?autoplay=1" 
                        frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                        allowfullscreen></iframe>
            </div>

            <div class="study-guide">
                <div class="glass study-content">
                    <div class="study-meta">
                        ${video.tags ? `<div class="tags-row">${video.tags.map(t => `<span class="study-tag">#${t}</span>`).join('')}</div>` : ''}
                    </div>
                    <h3 class="brand-font">${this.t.ui.actions.studyGuide}</h3>
                    <p class="guide-text">${video.long_description}</p>
                    
                    ${!isFocus && video.connection_hooks ? `
                        <div class="hooks-section">
                            <h4>${this.t.ui.detail.hooks_title}</h4>
                            <div class="hooks-list">${video.connection_hooks.map(h => `
                                <div class="hook-card interactable" onclick="window.app.search.set('${h}'); window.location.hash = '#'">
                                    <i class="fa-solid fa-link"></i> ${h}
                                </div>`).join('')}
                            </div>
                        </div>
                    ` : ''}

                    <div class="synthesis-section">
                        <h4>${this.t.ui.detail.synthesis_title}</h4>
                        <textarea class="synthesis-textarea" 
                                  placeholder="${this.t.ui.detail.synthesis_placeholder}"
                                  oninput="window.app.notes.set('${video.id}', this.value)">${this.notes.get(video.id)}</textarea>
                        
                        <button class="master-btn ${this.completed.get().includes(video.id) ? 'active' : ''}" 
                                onclick="window.app.completed.toggle('${video.id}')">
                            <i class="fa-solid fa-${this.completed.get().includes(video.id) ? 'check-double' : 'medal'}"></i>
                            ${this.completed.get().includes(video.id) ? this.t.ui.detail.master_btn_on : this.t.ui.detail.master_btn_off}
                        </button>
                    </div>
                </div>
            </div>

            ${isFocus ? `<button class="exit-focus-fab" onclick="window.app.deepFocus.toggle()"><i class="fa-solid fa-compress"></i></button>` : ''}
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
                    <span style="margin: 0 1rem; color: var(--text-dim);">|</span>
                    <a href="#investigar" class="artesdosul-link" style="opacity: 0.5; font-size: 0.7rem;">${this.t.ui.meta.vault_link}</a>
                </div>
            </div>
        `;
        parent.appendChild(footer);
    }

    renderHighlights(parent) {
        if (!this.t.ui.highlights || this.t.ui.highlights.length === 0) return;
        
        const randomIndex = Math.floor(Math.random() * this.t.ui.highlights.length);
        const highlight = this.t.ui.highlights[randomIndex];
        
        const container = document.createElement('div');
        container.className = 'container highlights-container';
        container.innerHTML = `
            <div class="highlight-card glass">
                <div class="highlight-header">
                    <i class="fa-solid fa-lightbulb"></i>
                    <span>Destaque de Conteúdo</span>
                </div>
                <div class="highlight-body">
                    <div class="highlight-item insight">
                        <label>INSIGHT</label>
                        <p>"${highlight.insight}"</p>
                    </div>
                    <div class="highlight-divider"></div>
                    <div class="highlight-item solution">
                        <label>SOLUÇÃO</label>
                        <p>${highlight.solution}</p>
                    </div>
                </div>
            </div>
        `;
        parent.appendChild(container);
    }

    /**
     * UTILS
     */
    extractVideoId(url) {
        const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
        const match = url.match(regExp);
        return (match && match[2].length === 11) ? match[2] : null;
    }

    randomizeChallenge() {
        // Only include videos that are NOT in the 'investigar' category
        const pool = this.t.videos.filter(v => v.category.toLowerCase() !== 'investigar');
        const uncompleted = pool.filter(v => !this.completed.get().includes(v.id));
        const source = uncompleted.length > 0 ? uncompleted : pool;
        
        if (source.length === 0) return;
        
        const randomVideo = source[Math.floor(Math.random() * source.length)];
        window.location.hash = `#video/${randomVideo.id}`;
    }
}

window.app = new App();
