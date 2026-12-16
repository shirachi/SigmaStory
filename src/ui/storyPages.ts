import type { QuestDef } from '../sim/types';

const voices=`Easy now. Take the bread. You asked me to wake you if you started calling out that name again.
You nearly knocked my hat off running past. I called after you. You never turned.
Mind the steps. The archive has sunk an inch every winter since we started recording everyone’s middle names.
We asked the girl to draw her family. She drew the search party.
One spoonful. Last time I tried two I remembered being a turnip.
Warm your hands. The girl left her bowl upside down. Where I grew up that meant someone was coming back.
Something in my hat keeps whispering the same number. I would dearly like to take my hat off.
I know the pace of every foot on this ridge. Hers went from a walk to a run in a heartbeat.
Hold that corner down. See those little pinpricks? I never put them there.
Some roads are easier to erase than the people who walked them.
When the choir pauses for breath, listen to the people outside the door.
One of the cobbles just bit through a steel boot. I laid that street myself.
A hearth should keep a family warm long after the last coal goes dark.
Watch the ash on the rim. The wind blows one way and the ash goes the other.
They fed the fire everything in the village. It still asked for breakfast.
The sentries are standing guard over an empty chair. Nobody remembers who sat there.
I can get a boat across. Getting the same number of passengers off it is the tricky part.
Count the seconds between the flash and the thunder. If you get to one, run.
Hold this door with me. There are two more children under the stairs.
I used to love the sound of thunder. Now I hear the roof coming off.
Take this. I kept it dry for you all the way through the storm.
Follow the lanterns tied with blue string. The red ones mark a very ambitious goat trail.
Listen for the click before you step. Bamboo should never click twice.
I set two bowls out every night. Sometimes I find both washed in the morning.
You can tell which way the wind went by the taste of the tea.
Those little teeth took a perfect crescent out of every leaf in the best row.
Let the steam do the asking. Keep that paper still.
Three cups, please. One for the pilgrim and two for the walk.
The red dust never washes out. You can tell who came through here years later.
Those geckos sleep in the wheel ruts. The pilgrims have worn a new road going around them.
I kept a strip of his cloak. After all these years it still smells of cedar.
We used to bake bread in the ashes after firing. Now even the stones blister.
She asked me to read every name aloud. I ran out of daylight before she ran out of names.
Eight ropes are worn through. The ninth still has the maker’s chalk on it.
I would like my bell tower back. The cranes have elected a new abbot.
See the tiny letters under the lip? I cast them backwards so you could read them in the water.
Stand back when the Keeper raises both hands. The whole tower answers.
Every light on this coast has a keeper. One of them has been burning for a hundred years without oil.
The crabs learned to knock. Last night I actually let one in.
Salt eats iron faster than I can buy it. Shell lasts a whole season.
A good diver knows when to come up. These days the spears decide for us.
They weigh the pearls twice. Nobody counts the boats that came back empty.
I almost missed her signal. It came from the one stretch of sea I knew was empty.
The tune is lovely until you catch yourself walking straight into the tide.
Give me a clear lens and I can read a lantern a mile away.
The water over the crown is dead still, even when the rest of the bay is breaking.
I can name every pearl we collected. I wish I could name the divers instead.
That great wheel overhead used to turn in time with our lamp.
I found a wisp asleep between Tuesday and Wednesday. That explains the long week.
A wick woven from that thread can burn all night on one drop of oil.
The knights salute the same empty balcony every hour.
I slept in my boots for twenty years. The first night I took them off I dreamed of home.
The moths are thick enough to make the astronomers declare a second sunset.
Four scales should shade the glass just enough. Keep your eyes shut until I say.
That light was there before the first gear turned. Hold the chart up against it.
One night. That is all the time we need to draw the road back.
Your letters arrived out of order. I put them in order of the postmarks and found a map.
I watched him cut the page out. I thought he was burning it. He folded it into a boat.
A key cut on both sides opens the way home too. Remember that.
The wall hums when somebody on the other side says your name.
Our sun rises twice. I still wake up for the first one.
If your hair stands up on the dock, take three steps back.
The skiffs have enough charge to leave. I prefer them to have enough to land.
Our first houses were upside-down boats. We left the anchors on for luck.
I used to sing the high part. Then I found a voice under mine on the oldest recording.
Hear that hiss? It stops every time the little voice tries to speak.
They ate the entire garden except the scarecrow. They seem to respect his office.
I can hammer this metal thin enough to hear a heartbeat through it.
The ink ran when the page got wet. The footprints stayed perfectly clear.
There is a reindeer asleep against the throne room door. The entire court is trapped inside.
The laughter repeats every nine seconds. Someone put it there on purpose.
Five different angles. One second of clear glass from each should be enough.
He was offered a hand in front of the whole court. I heard him ask what it would cost.
Keep to the inside of the road. A loose stone can roll for a long time down there.
Before you go, promise me you will listen for a reply.
The castle was built from the roof down. The deepest room is the newest.
When he shouts over you, remember all the names he tried to drown out.
Pack a spare pair of socks. The mustard goes right through leather.
The hounds chase anything that squeaks. My left boot has betrayed me twice.
You can smell the capital from here. We tell visitors it is the royal bakery.
A guard without a lance is just a man standing in a very long queue.
Keep your voice down. The children think this is a sewing club.
Half those knights taught me to ride. I wish they would let me pass.
The dragons learned to toast the buns before stealing them.
Leave a place at the table for whoever comes down from the hill last.
When I break a loaf in half I give away the bigger piece before I can change my mind.
Every year the cloak gets heavier. Two pages have to carry the hem now.
There are names carved into every step. The last few are in a child’s hand.
Look at his fingers. He has held that crown so long he cannot open them.
I can lift the crown easily. It is the empty coat I cannot pick up.
My whole life I have announced a king who would never die. What do I say tomorrow?
You came all this way to ask a question. Sit beside me and ask it.
The ink is still wet. She stood on a stool to reach the bottom of the page.
I remember her banging on my door with both fists. She wanted every lantern in the meadow lit.
There is room on the stone for one more. She saved you the end with the sunshine.
You remember her name now. Shall we read the rest together?`.split('\n');

export function storyPages(q:QuestDef) {
  const index=Number(q.id.slice(7))-1;
  const line=q.id==='lumi_linen'?'Room seven checked out this morning. The pillows stayed. They have requested a late breakfast.':voices[index];
  if(!line)return [q.description];
  const cut=q.description.lastIndexOf('. ',q.description.length-8);
  return ['“'+line+'”',...(cut>20?[q.description.slice(0,cut+1),q.description.slice(cut+2)]:[q.description])];
}

export function bindPages(root:HTMLElement,quests:Record<string,QuestDef>){
  root.querySelectorAll<HTMLButtonElement>('[data-start],[data-accept-quest]').forEach(accept=>{
    const q=quests[(accept.dataset.start??accept.dataset.acceptQuest)!];
    if(!q.mainLine&&q.id!=='lumi_linen')return;
    const pages=storyPages(q);
    const card=accept.closest<HTMLElement>('.quest-card')!;
    const text=card.querySelector<HTMLElement>('p')??card.children[1] as HTMLElement;
    const row=document.createElement('div');
    row.className='story-pages';
    row.innerHTML='<button type="button" class="pixel-btn">Previous</button><strong></strong><button type="button" class="pixel-btn">Next</button>';
    text.after(row);
    const [back,next]=row.querySelectorAll('button');
    let page=0;
    const show=()=>{
      text.textContent=pages[page];text.setAttribute('aria-live','polite');
      row.querySelector('strong')!.textContent=(page+1)+' / '+pages.length;
      back.disabled=page===0;
      const last=page===pages.length-1;
      next.style.display=last?'none':'';
      accept.style.display=last?'':'none';
      accept.disabled=!last;
    };
    back.onclick=()=>{page--;show();};
    next.onclick=()=>{page++;show();if(accept.disabled===false)accept.scrollIntoView({block:'nearest'});};
    show();
  });
}
