// Titles/order verified against the owner's LiveKlass CORE RESET : Block.
export const groups=[
  {label:'Orientation',title:'Before you start',summary:'Learn what changed after birth and assess your starting point.',lessons:[
    {title:'Diastasis recti recovery basics: what happened to my body after childbirth?',tip:'Understand the starting point of your postpartum recovery.'},
    {title:'Diastasis recti self-check',tip:'Observe the area above and below your belly button. This is a self-check, not a diagnosis.'}]},
  {label:'Week 1',title:'Rectus abdominis awareness and breathing reset',summary:'Explore the movement of the rectus abdominis and practice breathing.',lessons:[
    {title:'Week 1: Rectus abdominis awareness and breathing reset',tip:'Notice how your abdomen and rib cage respond as you breathe.'},
    {title:'Week 1: Follow-along workout',tip:'Prepare your equipment as shown by your coach.'}]},
  {label:'Week 2',title:'Back activation and diaphragm connection',summary:'Explore the relationship between the diaphragm and back muscles.',lessons:[
    {title:'Week 2: Back activation and diaphragm connection',tip:'Bring awareness to the back of the rib cage and your breath.'},
    {title:'Week 2: Follow-along workout',tip:'Work at a comfortable pace.'}]},
  {label:'Week 3',title:'Abdominal pressure and transverse abdominis activation',summary:'Explore managing abdominal pressure and engaging the transversus abdominis.',lessons:[
    {title:'Week 3: Releasing abdominal pressure and activating the transversus abdominis',tip:'Observe the difference between holding tension and controlled movement.'},
    {title:'Week 3: Follow-along workout',tip:'Use the guidance in the video and adapt the movement to your comfort.'}]},
  {label:'Week 4',title:'Toe–ankle connection and lower-body foundations',summary:'Explore lower-body movements that connect the feet, toes and ankles.',lessons:[
    {title:'Week 4: Toe–ankle connection and lower-body foundations',tip:'Bring the principles into lower-body movement.'},
    {title:'Week 4: Follow-along workout',tip:'Practice the movements in a range you can control.'}]}
];
export const lessons=groups.flatMap(g=>g.lessons.map(l=>({...l,day:g.label,module:g.title})));
