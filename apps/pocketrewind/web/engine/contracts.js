import {languages,messages,partIds} from './i18n.js'

export const inspectorData=Object.fromEntries(partIds.map(id=>[id,Object.fromEntries(
  Object.keys(languages).map(lang=>[lang,{title:messages[lang][id],description:messages[lang][id+'Info']}])
)]))
export const devices={
  cassette:['belt','contact','joint','head','hub','motor','capacitor','chip','resistor','wire','board'],
  torch:['spring','cell','joint','mirror','contact','switch','board'],
  clock:['gear','coil','striker','hub'],
  camera:['shutter','advance','lens','flash','joint','board'],
  radio:['fuse','wire','tuner','dial','contact','capacitor','speaker','board'],
  fan:['axle','wire','joint','switch','motor','board']
}
export const tools=['screwdriver','tweezers','brush','solder','parts']
const replace=['tweezers','parts'], clean=['brush'], weld=['solder']
const fault=(id,issue,tools=replace)=>({id,issue,tools})
const belt=fault('belt','snapped'), contacts=fault('contact','oxide',clean),
 joint=fault('joint','cracked',weld), spring=fault('coil','loose'),
 shutter=fault('shutter','stuck'), gear=fault('advance','snapped'), fuse=fault('fuse','blown'),
 wire=fault('wire','loose',weld), axle=fault('axle','stuck')
const tickets={
  cassette:[[belt],[contacts,belt],[joint,fault('head','dust',clean),belt]],
  torch:[[fault('spring','oxide',clean)],[fault('cell','dead'),joint],
    [fault('mirror','cracked'),contacts,fault('switch','stuck')]],
  clock:[[fault('gear','stuck')],[spring,fault('gear','dust',clean)],
    [fault('gear','offset'),fault('striker','loose',['screwdriver']),spring]],
  camera:[[shutter],[gear,fault('lens','dust',clean)],[fault('flash','snapped'),shutter,gear]],
  radio:[[fuse],[fault('wire','cracked',weld),fault('dial','oxide',clean)],[fuse,fault('tuner','loose',weld),contacts]],
  fan:[[axle],[fault('wire','snapped',weld),fault('motor','dust',clean)],[axle,joint,wire]]
}
export const contracts=Object.keys(devices).flatMap((device,i)=>tickets[device].map((faults,n)=>({
  id:device+'-'+(n+1),device,free:i<2,faults
})))
