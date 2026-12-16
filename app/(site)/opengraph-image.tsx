import { ImageResponse } from 'next/og';
export const size={width:1200,height:630};
export const contentType='image/png';
export default function Image(){return new ImageResponse(<div style={{display:'flex',width:'100%',height:'100%',alignItems:'center',justifyContent:'center',background:'#0a0a0b',color:'#fafafa',fontSize:72,fontWeight:700}}>OwenFX</div>,size);}
