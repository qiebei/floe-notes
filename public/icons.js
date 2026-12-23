const paths={
 plus:'M12 4v16M4 12h16',menu:'M3 6h18M3 12h18M3 18h18',back:'m15 5-7 7 7 7',
 notes:'M5 3h14v18H5zM9 8h6M9 12h6M9 16h4',
 diary:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
 pin:'M8 3h8l-1 7 4 4v1H5v-1l4-4zM12 15v7',
 tag:'M10 3 6 21M18 3l-4 18M4 9h17M3 15h17',
 settings:'m10 2 4 0 .8 2.6 2 .9 2.6-.9 2 3.7-1.9 2v3.4l1.9 2-2 3.7-2.6-.9-2 .9L14 22h-4l-.8-2.6-2-.9-2.6.9-2-3.7 1.9-2v-3.4l-1.9-2 2-3.7 2.6.9 2-.9zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 cloud:'M7 19a5 5 0 0 1-1-10 7 7 0 0 1 13 2 4 4 0 0 1-1 8z',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
 sort:'M4 6h11M4 11h8M4 16h5M18 5v15l-3-3m3 3 3-3',
 edit:'M4 16 17 3l4 4-13 13-5 1zM14 6l4 4',
 eye:'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 image:'M3 3h18v18H3zM3 17l6-6 4 4 3-3 5 5M16 8h.5',
 more:'M5 12h.5M12 12h.5M19 12h.5',
 local:'M3 4h18v13H3zM8 21h8M12 17v4',
 calendar:'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',
 check:'m4 12 5 5L20 6'
}
export const icon=name=>'<i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(name==='more'?3:1.7)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg></i>'
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))
