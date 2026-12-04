"""Validate the new CVBS data representation independently of RF and ESP-IDF."""
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
ROOT=Path(__file__).resolve().parents[1]

@unittest.skipUnless(shutil.which('cc'), 'Host C compiler required')
class CompositeDSP(unittest.TestCase):
    def test_six_bit_codes_state_mask_and_colour_units(self):
        source=r'''
#include <assert.h>
#include <stdint.h>
#include <math.h>
#define VFP_ATTR
#include "video_cvbs_dsp.h"
int main(void) {
 uint8_t x[1024], changed[1024];int16_t a[128],b[128];
 for(unsigned j=0;j<1024;j++){x[j]=(j*7u)&63u;changed[j]=x[j]|((j&3u)<<6);}
 vf_disc_cvbs(x,128,a);vf_disc_cvbs(changed,128,b);
 for(unsigned j=0;j<128;j++)assert(a[j]==b[j]);
 for(unsigned code=0;code<64;code++){
  for(unsigned j=0;j<1024;j++)x[j]=code|192u;
  vf_disc_cvbs(x,128,a);
  assert(abs(a[0]-(int)lround(code*768.0/63.0-307))<=1);
 }
 // Exhaust all sums of four unique 50 ns codes; state bits never contribute.
 for(unsigned sum=0;sum<=252;sum++){
  unsigned remaining=sum;for(unsigned j=0;j<4;j++){unsigned c=remaining>63?63:remaining;x[2*j]=x[2*j+1]=c|192u;remaining-=c;}
  vf_disc_cvbs(x,1,a);assert(a[0]==(int)((sum*192u+31u)/63u)-307);
 }
 for(unsigned P=9;P<=11;P+=2)for(unsigned S=1;S<=4;S*=2){
  const unsigned g=8;int32_t acc[11],other[11];
  for(unsigned j=0;j<1024;j++){x[j]=20+(unsigned)lround(8+7*cos(j*.57));changed[j]=x[j]|((j&3u)<<6);}
  vc_acc_cvbs(x,g,acc,P,S);vc_acc_cvbs(changed,g,other,P,S);
  for(unsigned m=0;m<P;m++){
   double expected=0;for(unsigned j=0;j<g;j++)expected+=x[(j*P+m)*S]*96.0*S/63.0;
   assert(abs(acc[m]-(int)lround(expected))<=1);assert(acc[m]==other[m]);
  }
 }
 return 0;
}
'''.replace('#include <math.h>', '#include <math.h>\n#include <stdlib.h>')
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp);(path/'test.c').write_text(source)
            subprocess.run(['cc','-O2','-Wall','-Wshadow','-Werror','-I'+str(ROOT/'firmware/overlay'),str(path/'test.c'),'-lm','-o',str(path/'check')],check=True)
            subprocess.run([str(path/'check')],check=True)
