(() => {
  const norm=text=>String(text||'').toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const series = {'ismo':'ismo','ted ed':'ted','teded':'ted','ted':'ted','schoolhouse rock':'schoolhouse','schoolhouse':'schoolhouse','school house rock':'schoolhouse','canadian shorts':'canadian','canadian animated shorts':'canadian'};
  const subjects={'english':'english','esl':'esl','english as a second language':'esl','media studies':'media','media':'media','geography':'geography','history':'history','art':'art','economics':'economics','law':'law','philosophy':'philosophy','politics':'politics','politics and civics':'politics','science':'science','sociology':'sociology'};
  window.lessonFilter = (text,geo=false) => {
    const q=norm(text);
    const numeric=/^(?:(lesson|module|cgc1w) *)?(\d+)$/.exec(q);
    if(numeric){
      const [,prefix,n]=numeric;
      const course=prefix==='cgc1w'||(!prefix && +n<=78 && (geo||/^0\d/.test(n)));
      const code=course ? 'CGC1W-'+String(+n).padStart(3,'0'):String(+n);
      const m=d=>d.code===code;m.numeric=true;return m;
    }
    const track=Object.hasOwn(series,q) && series[q];
    if(track)return d=>d.track===track;
    if(Object.hasOwn(subjects,q))return d=>d.subject===subjects[q];
    if(q==='cgc1w'||q==='explore canada')return d=>d.code.startsWith('CGC1W-');
    const words=q.replace(/\bted ed\b/g,'teded').split(' ').filter(Boolean);
    return d=>{
      const hay=' '+norm(d.text).replace(/\bted ed\b/g,'teded')+' ';
      return words.every(w=>{
        if(w==='esl')return d.subject==='esl';
        if(w==='ismo'||w==='teded'||w==='schoolhouse')return d.track===series[w];
        if(w==='cgc1w')return d.code.startsWith('CGC1W-');
        if(w==='symbolism' && d.skills.some(skill=>['Visual symbolism','Allusion','Motif'].includes(skill)))return true;
        return w.length<3 ? hay.includes(' '+w+' ') : hay.includes(w);
      });
    };
  };
})();
