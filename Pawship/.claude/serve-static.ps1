param([string]$Root,[int]$Port)
$l=New-Object System.Net.HttpListener; $l.Prefixes.Add("http://localhost:$Port/"); $l.Start()
$types=@{'.html'='text/html; charset=utf-8';'.css'='text/css';'.js'='application/javascript';'.png'='image/png';'.webp'='image/webp';'.jpg'='image/jpeg';'.svg'='image/svg+xml';'.json'='application/json'}
while($l.IsListening){ $c=$l.GetContext(); $p=[Uri]::UnescapeDataString($c.Request.Url.AbsolutePath.TrimStart('/')); if($p -eq ''){$p='index.html'}
 $f=Join-Path $Root $p; if(Test-Path $f -PathType Leaf){ $b=[IO.File]::ReadAllBytes($f); $e=[IO.Path]::GetExtension($f).ToLower(); $c.Response.ContentType= if($types[$e]){$types[$e]}else{'application/octet-stream'}; $c.Response.Headers.Add('Cache-Control','no-store'); $c.Response.OutputStream.Write($b,0,$b.Length)} else {$c.Response.StatusCode=404}
 $c.Response.Close() }
