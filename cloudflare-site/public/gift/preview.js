const firstName=document.querySelector('#first'), topic=document.querySelector('#topic');
for(const name of giftNames) firstName.add(new Option(name,name));
for(const {label,id} of giftMessages) topic.add(new Option(label,id));
function preview(){
  const message=giftMessages[topic.selectedIndex];
  document.querySelector('#summary').textContent=firstName.value+' · '+message.label;
  document.querySelector('#quote').textContent='“Ho ho ho! Hello, '+firstName.value+'! It’s Santa. The elves are wrapping presents, and I’ve got a special message just for you! '+message.line+'”';
}
firstName.onchange=topic.onchange=preview;
preview();
document.querySelector('#picker').hidden=false;
document.querySelector('#try').hidden=false;
