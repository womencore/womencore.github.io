export const groups = [
  {label:'Start here',title:'Self-assessment',summary:'Get to know your starting point.',lessons:[
    {title:'Diastasis recti self-check',tip:'Observe your abdominal wall and note what you feel. This is a self-check, not a diagnosis.'}]},
  {label:'Day 1',title:'Breathing foundations',summary:'Notice how your rib cage moves.',lessons:[
    {title:'Check your breathing',tip:'Start with awareness, not force.'},
    {title:'Practice 360-degree breathing',tip:'Let your rib cage expand as you inhale.'},
    {title:'When your ribs feel stiff',tip:'Work within a comfortable range.'}]},
  {label:'Day 2',title:'Rib cage alignment',summary:'Connect breathing to upper-body movement.',lessons:[
    {title:'Prone Y-raise',tip:'Move your arms while keeping your head supported.'},
    {title:'Rib cage alignment at the wall',tip:'Practice a controlled breath with gentle alignment.'}]},
  {label:'Day 3',title:'Deep core activation',summary:'Coordinate breathing and abdominal control.',lessons:[
    {title:'Activate the transversus abdominis',tip:'Pay attention to how your lower abdominals respond.'},
    {title:'Basic toe tap',tip:'Control pressure and move slowly.'}]},
  {label:'Day 4',title:'Pelvic alignment',summary:'Explore pelvic movement and neutral alignment.',lessons:[
    {title:'Pelvic tilts',tip:'Explore the movement in a comfortable range.'},
    {title:'Maintain a neutral pelvis (C-curve)',tip:'Use a mirror if it helps you notice your alignment.'}]},
  {label:'Day 5',title:'Inner thigh activation',summary:'Connect the hip adductors with functional standing.',lessons:[
    {title:'Activate the inner thighs lying down',tip:'Prepare a cushion or pillow.'},
    {title:'Activate the inner thighs seated',tip:'Keep your feet in contact with the floor.'},
    {title:'Standing with good alignment',tip:'Notice the way your feet meet the floor.'}]},
  {label:'Day 6',title:'Glute activation',summary:'Build control in all-fours and standing movements.',lessons:[
    {title:'Bird dog (all fours)',tip:'Use a range you can control.'},
    {title:'Single-leg standing: gluteus medius',tip:'Prepare stable support if you need it.'},
    {title:'Sit and stand using your glutes',tip:'Practice a controlled transition.'}]},
  {label:'Day 7',title:'Your core in everyday life',summary:'Bring your practice into sitting, standing, and walking.',lessons:[
    {title:'Standing: the full review',tip:'Notice your alignment as you stand.'},
    {title:'Sitting with good alignment',tip:'Observe how you distribute weight while seated.'},
    {title:'Walking with good alignment',tip:'Practice placing your foot with control.'}]}
];
export const lessons = groups.flatMap(g => g.lessons.map(l => ({...l, day:g.label, module:g.title})));
