export type View='diagram'|'split'|'source';
// The source view shows printed code. Source mode means a draft is being edited.
export type Mode='home'|'edit'|'source'|'run';
export type ViewState=Readonly<{view:View;mode:Mode;phone:boolean}>;
export type ViewAction=
  |{type:'view';view:View}
  |{type:'mode';mode:Exclude<Mode,'home'>}
  |{type:'phone';phone:boolean}
  |{type:'open';view:View};

export function initialViewState(phone:boolean):ViewState{
  return {view:'diagram',mode:'home',phone};
}

export function transition(state:ViewState,action:ViewAction):ViewState{
  let {view,mode,phone}=state;
  if(mode==='home'&&action.type!=='open'&&action.type!=='phone')return state;
  switch(action.type){
    case 'view':
      if(mode!=='source')view=action.view;
      break;
    case 'mode':
      mode=action.mode;
      break;
    case 'phone':
      phone=action.phone;
      break;
    case 'open':
      view=action.view;
      mode='edit';
      break;
  }
  if(phone&&view==='split')view=mode==='source'?'source':'diagram';
  if(mode==='source'&&view==='diagram')view='source';
  return view===state.view&&mode===state.mode&&phone===state.phone
    ?state:{view,mode,phone};
}
