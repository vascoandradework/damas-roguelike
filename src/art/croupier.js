/* o dealer do blackjack; os braços são grupos à parte para se mexerem */
export const croupier = () => `<svg viewBox="0 0 300 210" aria-hidden="true">
<defs>
<linearGradient id="cqvest" x2="0" y2="1"><stop stop-color="#9c2a24"/><stop offset="1" stop-color="#5c120f"/></linearGradient>
<linearGradient id="cqskin" x2="0" y2="1"><stop stop-color="#f0c096"/><stop offset="1" stop-color="#d39665"/></linearGradient>
</defs>
<g stroke="#2a130a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
<path d="M84 212c0-52 18-77 45-86l21-5 21 5c27 9 45 34 45 86z" fill="#f6ecd6"/>
<path d="M103 212c0-44 9-70 27-84l20 42 20-42c18 14 27 40 27 84z" fill="url(#cqvest)"/>
<path d="M150 170v42" fill="none"/>
<g fill="#e8b645" stroke-width="2"><circle cx="157" cy="183" r="3.4"/><circle cx="157" cy="199" r="3.4"/></g>
<g class="cqhead">
<path d="M136 104v22q14 12 28 0v-22z" fill="#d39665"/>
<path d="M116 66q-9 0-8 11t11 11M184 66q9 0 8 11t-11 11" fill="#dfa677"/>
<path d="M117 58c0 38 13 56 33 56s33-18 33-56c0-22-13-33-33-33s-33 11-33 33z" fill="url(#cqskin)"/>
<path d="M115 62c-3-29 9-45 35-45s38 16 35 45l-7-15q-28 7-56 0z" fill="#4a2a18"/>
<path d="M112 49q38-15 76 0l-3 11q-35-11-70 0z" fill="#2f7d4f"/>
<path d="M115 59q35-13 70 0l9 14q-44-16-88 0z" fill="#3fa868" fill-opacity=".88"/>
<g class="cqeyes" fill="#2a130a" stroke="none"><ellipse cx="137" cy="78" rx="3.6" ry="4.6"/><ellipse cx="163" cy="78" rx="3.6" ry="4.6"/></g>
<path d="M150 80q5 8-2 9" fill="none" stroke="#a8693d"/>
<path d="M138 99q12 8 24 0" fill="none"/>
</g>
<path d="M150 128l-19-9v19zM150 128l19-9v19z" fill="#1d1a22"/><circle cx="150" cy="128" r="4.5" fill="#1d1a22"/>
<g class="cqarm l"><path d="M92 146c-20 14-31 32-27 47 3 11 20 12 46 8l-2-17q-15 2-18 0 2-11 14-20z" fill="#f6ecd6"/><path d="M108 183l10-1v20l-9 1z" fill="#e8b645"/><path d="M118 183q16-3 21 6 2 11-9 12l-12 1z" fill="url(#cqskin)"/></g>
<g class="cqarm r"><path d="M208 146c20 14 31 32 27 47-3 11-20 12-46 8l2-17q15 2 18 0-2-11-14-20z" fill="#f6ecd6"/><path d="M192 183l-10-1v20l9 1z" fill="#e8b645"/><path d="M182 183q-16-3-21 6-2 11 9 12l12 1z" fill="url(#cqskin)"/></g>
</g></svg>`;
