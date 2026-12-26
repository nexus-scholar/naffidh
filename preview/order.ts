import {library as examples} from '../src/algorithms/library.ts';
import type {Program,Expression} from '../src/core/model.ts';

// Local review fixture. Inserted after Double only in the memory preview.
const ref=(name:string):Expression=>({kind:'name',name});
const program:Program={
  name:'Order',
  variables:['Price','Qty','Cost','Fee','Total'].map(name=>({name,type:'INTEGER'})),
  body:[
    {id:'price',kind:'read',target:'Price'},
    {id:'qty',kind:'read',target:'Qty'},
    {id:'cost',kind:'assign',target:'Cost',expression:{kind:'binary',op:'*',left:ref('Price'),right:ref('Qty')}},
    {id:'fee',kind:'assign',target:'Fee',expression:{kind:'binary',op:'DIV',left:ref('Cost'),right:{kind:'integer',value:10}}},
    {id:'total',kind:'assign',target:'Total',expression:{kind:'binary',op:'+',left:ref('Cost'),right:ref('Fee')}},
    {id:'output',kind:'write',expression:ref('Total')},
  ]
};
export const library=[{id:'Order',title:'تَكْلِفَةُ الطَّلَبِ',program},...examples];
