/* Provider-enforced JSON structure, with local validation as a second boundary. */
(function(root){
  const object=properties=>({type:'object',properties,additionalProperties:false});
  const s={type:'string'}, id={type:'integer'};
  root.MomentumResponseFormat={type:'json_schema',schema:{...object({
    reply:s,phase:{type:'string',enum:['opening','foundation','discovery','direction','open']},
    candidates:{type:'array',items:object({id,why:s})},
    confirmed:{type:'array',items:object({id,level:{type:'integer'},evidence:s})},
    costs:{type:'array',items:s},open:{type:'array',items:s},
    proposals:{type:'array',items:object({title:s,why:s})},
    concern:{type:'boolean'},ack:{type:'boolean'},shift:{type:'boolean'},document:{type:'boolean'},
    // 6 Dec 2026: what the person stated about themselves (saved on the device by chat-sync.js) and the app screens for the next step
    facts:object({serviceType:{type:'string',enum:['combat','support','other','national']},serviceStatus:{type:'string',enum:['discharged','serving']},dischargeMonth:s,
      bagrut:{type:'string',enum:['full','partial','none']},bagrutAvg:{type:'number'},psychometric:{type:'string',enum:['done','planning','no']},psyScore:{type:'integer'},
      goals:{type:'array',items:{type:'string',enum:['study','job','fast_money','big_trip','business','driving','own_place','bagrut_psy','money_order','rest']}},
      fields:{type:'array',items:{type:'string',enum:['tech_cs','engineering','business','health','education','psych_social','law_social','design_media','security','trades','hospitality','agri_env','sport']}},
      region:{type:'string',enum:['north','haifa','center','tel_aviv','jerusalem','south','judea_samaria']}}),
    actions:{type:'array',items:object({go:{type:'string',enum:['fieldquiz','matches','total','grantplan','deposit','scholarships','degrees','professions','courses','cv','interviewsim','deadlines','path','mytasks','psychometric','studypaths','employers','prefwork','contacts','budgetplan','onboarding','mentoring','workerrights','apartment']},label:s})}
  }),required:['reply']}};
})(window);
